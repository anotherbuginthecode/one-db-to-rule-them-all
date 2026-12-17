import { Hono } from "hono"
import type { IngestResult } from "../application/ingest-page"
import type { DocumentSummary } from "../domain/document"
import { InvalidLinkError } from "../domain/link"

type Deps = {
  checkDatabase: () => Promise<void>
  ingestPage: (link: string) => Promise<IngestResult>
  listDocuments: () => Promise<DocumentSummary[]>
}

// Everything is passed in, so tests don't need a real Postgres or OpenAI.
export function createApp({ checkDatabase, ingestPage, listDocuments }: Deps) {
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

  // The caller waits until the page is ingested. pg-boss changes this in phase 2.
  app.post("/documents", async (c) => {
    const body = await c.req.json<{ url?: unknown }>().catch(() => null)
    if (typeof body?.url !== "string") return c.json({ error: 'Send {"url": "..."}' }, 400)

    try {
      const result = await ingestPage(body.url)
      return c.json(result, result.status === "ingested" ? 201 : 200)
    } catch (error) {
      if (error instanceof InvalidLinkError) return c.json({ error: error.message }, 400)
      console.error("Ingestion failed:", error)
      return c.json({ error: "Could not ingest the page, see GET /documents" }, 502)
    }
  })

  app.get("/documents", async (c) => c.json(await listDocuments()))

  return app
}
