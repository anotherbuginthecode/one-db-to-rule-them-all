import { serve } from "@hono/node-server"
import { ask } from "./application/ask"
import { ingestPage } from "./application/ingest-page"
import { search } from "./application/search"
import { createApp } from "./http/app"
import { complete } from "./infrastructure/groq/complete"
import { embed } from "./infrastructure/openai/embed"
import { createDocumentRepository } from "./infrastructure/postgres/document-repository"
import { createFindChunks } from "./infrastructure/postgres/find-chunks"
import { pool } from "./infrastructure/postgres/pool"
import { fetchPage } from "./infrastructure/web/fetch-page"
import { toMarkdown } from "./infrastructure/web/to-markdown"

const documents = createDocumentRepository(pool)
const findChunks = createFindChunks(pool)

const app = createApp({
  checkDatabase: async () => {
    await pool.query("SELECT 1")
  },
  ingestPage: (link) => ingestPage(link, { fetchPage, toMarkdown, embed, documents }),
  listDocuments: () => documents.list(),
  search: (query, options) => search(query, options, { embed, findChunks }),
  ask: (question) => ask(question, { embed, findChunks, complete }),
})

// Without this, a dropped idle connection (e.g. Postgres restarting) crashes the app.
pool.on("error", (error) => console.error("Postgres connection error:", error.message))

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 3000) }, ({ port }) => {
  console.log(`Listening on http://localhost:${port}`)
})
