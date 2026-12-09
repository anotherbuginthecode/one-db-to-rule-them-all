import { Pool } from "pg";
import { ingest } from "../ingestion/ingest.js";
import { createEmbeddingProvider } from "../ingestion/provider.js";

const [command, filename, ...extra] = process.argv.slice(2);

if (command !== "ingest" || !filename || extra.length > 0) {
  console.error("Usage: npm run cli -- ingest <file.md|file.txt>");
  process.exitCode = 1;
} else {
  const pool = new Pool({ connectionTimeoutMillis: 3_000 });

  try {
    const result = await ingest(pool, process.cwd(), filename, createEmbeddingProvider);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
