import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { chunkDocument } from "../../dist/ingestion/chunk.js";

const countTokens = (text) => text.split(/\s+/).length + 2;

test("the Tautz fixture preserves its source metadata and headings deterministically", async () => {
  const source = await readFile(
    new URL("../../datasets/tautz-2004-honeybee-odometry.md", import.meta.url),
    "utf8",
  );
  const parsed = await chunkDocument(source, true, countTokens);

  assert.deepEqual(await chunkDocument(source, true, countTokens), parsed);
  assert.equal(parsed.doi, "10.1371/journal.pbio.0020211");
  assert.match(parsed.title, /Honeybee Odometry/);
  assert.deepEqual(parsed.chunks.map((chunk) => chunk.heading), [
    "Research question", "Experimental design", "Findings", "Interpretation and limits",
  ]);
  assert.deepEqual(parsed.chunks.map((chunk) => chunk.ordinal), [0, 1, 2, 3]);
  assert.ok(parsed.chunks.every((chunk) => !chunk.text.includes("Source license")));
});

test("long paragraphs are split within the token budget and keep their heading", async () => {
  const text = Array.from({ length: 600 }, (_, index) => `word${index}`).join(" ");
  const { chunks } = await chunkDocument(`## Findings\n\n${text}`, true, countTokens);

  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => countTokens(chunk.text) <= 256));
  assert.ok(chunks.every((chunk) => chunk.heading === "Findings"));
  assert.equal(chunks.map((chunk) => chunk.text).join(" "), text);
});

test("plain text retains heading-like lines as content", async () => {
  const { chunks } = await chunkDocument("# Literal text\n\nSecond paragraph.", false, countTokens);
  assert.match(chunks[0].text, /^# Literal text/);
  assert.equal(chunks[0].heading, null);
});

test("empty documents and unsplittable tokens fail visibly", async () => {
  await assert.rejects(() => chunkDocument("# Title\n\n", true, countTokens), /no text/);
  await assert.rejects(() => chunkDocument("oversized", false, () => 257), /exceeds the token limit/);
});
