import { Hono } from "hono"

type Deps = {
  checkDatabase: () => Promise<void>
}

// The database check is passed in, so tests don't need a real Postgres.
export function createApp({ checkDatabase }: Deps) {
  const app = new Hono()

  app.get("/health", async (c) => {
    try {
      await checkDatabase()
      return c.json({ status: "ok", database: "up" })
    } catch (error) {
      console.error("Health check failed:", error)
      return c.json({ status: "error", database: "down" }, 503)
    }
  })

  return app
}
