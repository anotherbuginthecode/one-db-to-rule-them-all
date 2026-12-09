import assert from "node:assert/strict";
import { createEmbeddingProvider } from "../../dist/ingestion/provider.js";

const provider = await createEmbeddingProvider();
const sentence = "Honeybees signal how far away food is.";
const documents = await provider.embedDocuments([sentence, "Bees dance."]);
const query = await provider.embedQuery(sentence);

assert.equal(documents.length, 2);
for (const vector of [...documents, query]) {
  assert.equal(vector.length, 384);
  assert.ok(vector.every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(...vector) - 1) < 1e-5);
}
assert.ok(query.every((value, index) => Math.abs(value - documents[0][index]) < 1e-5));
console.log("LangChain + MiniLM OK: document and query embeddings have 384 finite values");
