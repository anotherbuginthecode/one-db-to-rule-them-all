import pg from "pg"
import pgvector from "pgvector/pg"

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // Teach each new connection to read the `vector` type.
  // The extension must already exist, so run `pnpm migrate` first.
  onConnect: async (client) => await pgvector.registerTypes(client),
})
