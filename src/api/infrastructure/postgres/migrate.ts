import { readdir, readFile } from "node:fs/promises"
import pg from "pg"
import { pendingMigrations } from "./pending-migrations"

const dir = new URL("../../../../migrations/", import.meta.url)

// A plain client, not the app pool: the pool expects the `vector` type,
// which doesn't exist until the first migration has run.
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()

try {
  // Only one process may migrate at a time.
  await client.query("SELECT pg_advisory_lock(hashtext('migrations'))")
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  const applied = await client.query("SELECT name FROM schema_migrations")
  const pending = pendingMigrations(
    await readdir(dir),
    applied.rows.map((row) => row.name),
  )

  for (const name of pending) {
    // The migration and its record are saved together, or not at all.
    await client.query("BEGIN")
    await client.query(await readFile(new URL(name, dir), "utf8"))
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name])
    await client.query("COMMIT")
    console.log(`Applied ${name}`)
  }

  if (pending.length === 0) console.log("Nothing to migrate")
} finally {
  // Closing the connection rolls back an unfinished transaction and releases the lock.
  await client.end()
}
