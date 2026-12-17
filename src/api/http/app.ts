import { Hono } from "hono"
import type { Answer } from "../application/ask"
import type { IngestResult } from "../application/ingest-page"
import type { DocumentSummary } from "../domain/document"
import { InvalidLinkError } from "../domain/link"
import { SEARCH_MODES, type SearchMode, type SearchResult } from "../domain/search"

type Deps = {
  checkDatabase: () => Promise<void>
  ingestPage: (link: string) => Promise<IngestResult>
  listDocuments: () => Promise<DocumentSummary[]>
  search: (query: string, options: { mode?: SearchMode }) => Promise<SearchResult[]>
  ask: (question: string) => Promise<Answer>
}

// Everything is passed in, so tests don't need a real Postgres or OpenAI.
export function createApp({ checkDatabase, ingestPage, listDocuments, search, ask }: Deps) {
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

  app.post("/search", async (c) => {
    const body = await c.req.json<{ query?: unknown; mode?: unknown }>().catch(() => null)
    const query = typeof body?.query === "string" ? body.query.trim() : ""
    const mode = SEARCH_MODES.find((m) => m === (body?.mode ?? "hybrid"))
    if (!query || !mode) {
      return c.json({ error: `Send {"query": "...", "mode": "${SEARCH_MODES.join(" | ")}"}` }, 400)
    }

    return c.json(await search(query, { mode }))
  })

  app.post("/ask", async (c) => {
    const body = await c.req.json<{ question?: unknown }>().catch(() => null)
    const question = typeof body?.question === "string" ? body.question.trim() : ""
    if (!question) return c.json({ error: 'Send {"question": "..."}' }, 400)

    try {
      return c.json(await ask(question))
    } catch (error) {
      console.error("Answering failed:", error)
      return c.json({ error: "Could not answer, try again" }, 502)
    }
  })

  return app
}
