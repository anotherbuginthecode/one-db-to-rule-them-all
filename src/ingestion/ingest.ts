import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import type { Pool } from "pg";
import { chunkDocument, type Chunk } from "./chunk.js";
import { EMBEDDING_DIMENSIONS, type EmbeddingProvider } from "./provider.js";

// Version 1 used the original paragraph splitter, before LangChain.
const INGESTION_VERSION = 2;

type PreparedRevision = {
  title: string | null;
  doi: string | null;
  chunks: (Chunk & { embedding: number[] })[];
};

export async function ingest(
  pool: Pool,
  rootDir: string,
  filename: string,
  createProvider: () => Promise<EmbeddingProvider>,
) {
  const root = await realpath(rootDir);
  const file = await realpath(resolve(root, filename));
  const path = relative(root, file);
  if (!path || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) {
    throw new Error("Choose a file inside the repository");
  }

  const extension = extname(file).toLowerCase();
  if (extension !== ".md" && extension !== ".txt") {
    throw new Error("Expected a .md or .txt file");
  }
  if (!(await stat(file)).isFile()) throw new Error("Expected a regular file");

  const sourcePath = path.split(sep).join("/");
  const bytes = await readFile(file);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);

  const existing = await pool.query(
    `SELECT 1 FROM documents d
     JOIN document_revisions r ON r.document_id = d.id
     WHERE d.source_path = $1 AND r.content_sha256 = $2 AND r.ingestion_version = $3`,
    [sourcePath, hash, INGESTION_VERSION],
  );

  let prepared: PreparedRevision | undefined;
  if (existing.rows.length === 0) {
    const provider = await createProvider();
    const parsed = await chunkDocument(source, extension === ".md", (text) => provider.countTokens(text));
    prepared = { title: parsed.title, doi: parsed.doi, chunks: [] };

    const embeddings = await provider.embedDocuments(parsed.chunks.map((chunk) => chunk.text));
    if (embeddings.length !== parsed.chunks.length) {
      throw new Error("The embedding provider returned the wrong number of vectors");
    }
    prepared.chunks = parsed.chunks.map((chunk, index) => {
      const embedding = embeddings[index];
      if (embedding.length !== EMBEDDING_DIMENSIONS || !embedding.every(Number.isFinite)) {
        throw new Error(`Invalid embedding for chunk ${chunk.ordinal}`);
      }
      return { ...chunk, embedding };
    });
  }

  const client = await pool.connect();
  let discardClient = false;

  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO documents (source_path) VALUES ($1)
       ON CONFLICT (source_path) DO NOTHING`,
      [sourcePath],
    );

    // Serialize writes per document and recheck after embedding outside the transaction.
    const { rows: [document] } = await client.query<{
      id: string;
      current_revision_id: string | null;
    }>(
      `SELECT id, current_revision_id
       FROM documents WHERE source_path = $1 FOR UPDATE`,
      [sourcePath],
    );
    const { rows: [revision] } = await client.query<{ id: string }>(
      `SELECT id FROM document_revisions
       WHERE document_id = $1 AND content_sha256 = $2 AND ingestion_version = $3`,
      [document.id, hash, INGESTION_VERSION],
    );

    let revisionId: string;
    let status: "imported" | "unchanged" | "reactivated";
    if (revision) {
      revisionId = revision.id;
      status = document.current_revision_id === revisionId ? "unchanged" : "reactivated";
    } else {
      if (!prepared) throw new Error("Revision disappeared. Retry the import.");

      const { rows: [created] } = await client.query<{ id: string }>(
        `INSERT INTO document_revisions
           (document_id, content_sha256, source_markdown, title, doi, ingestion_version)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [document.id, hash, source, prepared.title, prepared.doi, INGESTION_VERSION],
      );
      revisionId = created.id;
      status = "imported";

      for (const chunk of prepared.chunks) {
        await client.query(
          `INSERT INTO chunks (revision_id, ordinal, section_heading, content, embedding)
           VALUES ($1, $2, $3, $4, $5::vector)`,
          [revisionId, chunk.ordinal, chunk.heading, chunk.text, JSON.stringify(chunk.embedding)],
        );
      }
    }

    if (status !== "unchanged") {
      await client.query(
        "UPDATE documents SET current_revision_id = $1 WHERE id = $2",
        [revisionId, document.id],
      );
    }

    const { rows: [count] } = await client.query<{ total: number }>(
      "SELECT count(*)::int AS total FROM chunks WHERE revision_id = $1",
      [revisionId],
    );

    await client.query("COMMIT");
    return { sourcePath, revisionId, status, chunks: count.total };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}
