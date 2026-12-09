import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Pool } from "pg";
import { ingest } from "../../dist/ingestion/ingest.js";
import { EMBEDDING_DIMENSIONS } from "../../dist/ingestion/provider.js";

const connectionString = process.env.PHASE01_TEST_DATABASE_URL;
if (!connectionString) throw new Error("Set PHASE01_TEST_DATABASE_URL to a disposable database with pgvector installed");

const schema = `phase01_${randomBytes(8).toString("hex")}`;
const pool = new Pool({
  connectionString,
  options: `-c search_path=${schema},public`,
  connectionTimeoutMillis: 3_000,
});
let root;
let schemaCreated = false;
let legacyRevisionId;
const legacySource = "First paragraph.\n\nSecond paragraph.";

const createFakeProvider = async () => ({
  countTokens: (text) => text.split(/\s+/).length + 2,
  async embedDocuments(texts) {
    return texts.map((text) => {
      const bytes = createHash("sha256").update(text).digest();
      return Array.from({ length: EMBEDDING_DIMENSIONS }, (_, i) => (bytes[i % bytes.length] + 1) / 256);
    });
  },
});

before(async () => {
  root = await mkdtemp(join(tmpdir(), "phase01-fixtures-"));
  await pool.query(`CREATE SCHEMA ${schema}`);
  schemaCreated = true;
  const migration = await readFile(
    new URL("../../migrations/002_create_documents_metadata.sql", import.meta.url),
    "utf8",
  );
  await pool.query(migration);
  const { rows: [document] } = await pool.query(
    "INSERT INTO documents (source_path) VALUES ('legacy.txt') RETURNING id",
  );
  const { rows: [revision] } = await pool.query(
    `INSERT INTO document_revisions (document_id, content_sha256, source_markdown)
     VALUES ($1, $2, $3) RETURNING id`,
    [document.id, createHash("sha256").update(legacySource).digest("hex"), legacySource],
  );
  legacyRevisionId = revision.id;
  const fake = await createFakeProvider();
  for (const [ordinal, text] of legacySource.split("\n\n").entries()) {
    const [embedding] = await fake.embedDocuments([text]);
    await pool.query(
      "INSERT INTO chunks (revision_id, ordinal, content, embedding) VALUES ($1, $2, $3, $4::vector)",
      [revision.id, ordinal, text, JSON.stringify(embedding)],
    );
  }
  await pool.query("UPDATE documents SET current_revision_id = $1 WHERE id = $2", [revision.id, document.id]);
  await pool.query(await readFile(
    new URL("../../migrations/003_version_ingestion.sql", import.meta.url),
    "utf8",
  ));
});

after(async () => {
  try {
    if (schemaCreated) await pool.query(`DROP SCHEMA ${schema} CASCADE`);
  } finally {
    await pool.end();
    if (root) await rm(root, { recursive: true, force: true });
  }
});

test("unchanged imports skip inference and restoring content reactivates its revision", async () => {
  const filename = "paper.md";
  const initial = "# Paper\n\n- **DOI:** [10.1234/fixture](https://doi.org/10.1234/fixture)\n\n## Findings\n\nBees crossed water.\n";
  await writeFile(join(root, filename), initial);
  const a = await ingest(pool, root, filename, createFakeProvider);
  assert.equal(a.status, "imported");

  const mustNotLoad = async () => assert.fail("Known revisions must skip inference");
  const same = await ingest(pool, root, "./paper.md", mustNotLoad);
  assert.deepEqual(same, { ...a, status: "unchanged" });

  await writeFile(join(root, filename), initial.replace("water", "land"));
  const b = await ingest(pool, root, filename, createFakeProvider);
  assert.equal(b.status, "imported");
  assert.notEqual(a.revisionId, b.revisionId);
  await writeFile(join(root, filename), initial);
  const restored = await ingest(pool, root, filename, mustNotLoad);
  assert.deepEqual(restored, { ...a, status: "reactivated" });

  const { rows } = await pool.query(
    `SELECT d.current_revision_id, r.id, r.doi, c.section_heading, c.content,
            vector_dims(c.embedding) AS dimensions
     FROM documents d JOIN document_revisions r ON r.document_id = d.id
     JOIN chunks c ON c.revision_id = r.id
     WHERE d.source_path = $1 ORDER BY r.id`,
    [filename],
  );
  assert.deepEqual(rows.map((row) => row.content), ["Bees crossed water.", "Bees crossed land."]);
  assert.ok(rows.every((row) => row.current_revision_id === a.revisionId));
  assert.ok(rows.every((row) => row.dimensions === 384 && row.doi === "10.1234/fixture"));
  assert.ok(rows.every((row) => row.section_heading === "Findings"));

  await writeFile(join(root, "renamed.md"), initial);
  const renamed = await ingest(pool, root, "renamed.md", createFakeProvider);
  assert.notEqual(renamed.revisionId, a.revisionId);
  await assert.rejects(
    pool.query("UPDATE documents SET current_revision_id = $1 WHERE source_path = $2", [renamed.revisionId, filename]),
    { code: "23503" },
  );
});

test("reimporting a legacy document preserves its old chunks and uses the new splitter", async () => {
  await writeFile(join(root, "legacy.txt"), legacySource);
  const result = await ingest(pool, root, "legacy.txt", createFakeProvider);
  assert.equal(result.status, "imported");
  assert.notEqual(result.revisionId, legacyRevisionId);
  assert.equal(result.chunks, 1);

  const { rows } = await pool.query(
    `SELECT r.ingestion_version, count(c.*)::int AS chunks, d.current_revision_id
     FROM documents d JOIN document_revisions r ON r.document_id = d.id
     JOIN chunks c ON c.revision_id = r.id
     WHERE d.source_path = 'legacy.txt'
     GROUP BY r.ingestion_version, d.current_revision_id ORDER BY r.ingestion_version`,
  );
  assert.deepEqual(rows, [
    { ingestion_version: 1, chunks: 2, current_revision_id: result.revisionId },
    { ingestion_version: 2, chunks: 1, current_revision_id: result.revisionId },
  ]);
});

test("concurrent first imports persist only one revision and one series of chunks", { timeout: 10_000 }, async () => {
  const filename = "concurrent.md";
  await writeFile(join(root, filename), "## One\n\nOne paragraph.\n\n## Two\n\nAnother paragraph.");
  let arrivals = 0;
  let release;
  const ready = new Promise((resolve) => { release = resolve; });
  async function createTogether() {
    if (++arrivals === 2) release();
    await ready;
    return createFakeProvider();
  }

  const results = await Promise.all([
    ingest(pool, root, filename, createTogether),
    ingest(pool, root, filename, createTogether),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), ["imported", "unchanged"]);
  assert.equal(results[0].revisionId, results[1].revisionId);
  const { rows: [counts] } = await pool.query(
    `SELECT count(DISTINCT r.id)::int AS revisions, count(c.*)::int AS chunks
     FROM documents d JOIN document_revisions r ON r.document_id = d.id
     JOIN chunks c ON c.revision_id = r.id WHERE d.source_path = $1`,
    [filename],
  );
  assert.deepEqual(counts, { revisions: 1, chunks: 2 });
});

test("a provider failure leaves no document behind", async () => {
  await writeFile(join(root, "provider-failure.txt"), "A paragraph.");
  const fails = async () => ({
    ...await createFakeProvider(),
    async embedDocuments() { throw new Error("test provider failed"); },
  });
  await assert.rejects(ingest(pool, root, "provider-failure.txt", fails), /test provider failed/);
  const { rows } = await pool.query("SELECT id FROM documents WHERE source_path = 'provider-failure.txt'");
  assert.equal(rows.length, 0);
});

test("a rejected second chunk rolls back the previous chunk and the revision", async () => {
  const filename = "rollback.md";
  await writeFile(join(root, filename), "The current revision.");
  const initial = await ingest(pool, root, filename, createFakeProvider);
  await pool.query("ALTER TABLE chunks ADD CHECK (content <> 'Reject this chunk.')");
  await writeFile(join(root, filename), "## First\n\nThis chunk is inserted first.\n\n## Second\n\nReject this chunk.");

  await assert.rejects(ingest(pool, root, filename, createFakeProvider), { code: "23514" });

  const { rows } = await pool.query(
    `SELECT d.current_revision_id, r.id, c.content
     FROM documents d JOIN document_revisions r ON r.document_id = d.id
     JOIN chunks c ON c.revision_id = r.id WHERE d.source_path = $1`,
    [filename],
  );
  assert.deepEqual(rows, [{
    current_revision_id: initial.revisionId,
    id: initial.revisionId,
    content: "The current revision.",
  }]);
});
