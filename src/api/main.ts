import { serve } from "@hono/node-server"
import { createApp } from "./http/app"
import { pool } from "./infrastructure/postgres/pool"

const app = createApp({
  checkDatabase: async () => {
    await pool.query("SELECT 1")
  },
})

// Without this, a dropped idle connection (e.g. Postgres restarting) crashes the app.
pool.on("error", (error) => console.error("Postgres connection error:", error.message))

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, ({ port }) => {
  console.log(`Listening on http://localhost:${port}`)
})
