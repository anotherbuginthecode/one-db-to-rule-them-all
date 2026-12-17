import { createHash } from "node:crypto"
import { chunkMarkdown } from "../domain/chunk"
import { parseLink } from "../domain/link"
import { convertPage } from "./convert-page"
import type { DocumentRepository, Embed, FetchPage, ToMarkdown } from "./ports"

type Deps = {
  fetchPage: FetchPage
  toMarkdown: ToMarkdown
  embed: Embed
  documents: DocumentRepository
}

export type IngestResult = { url: string; status: "ingested" | "unchanged"; chunks?: number }

export async function ingestPage(link: string, deps: Deps): Promise<IngestResult> {
  const requested = parseLink(link).href // a bad link is rejected, not recorded

  try {
    const article = await convertPage(requested, deps)
    const hash = createHash("sha256").update(`${article.title}\n${article.markdown}`).digest("hex")

    // Same content as last time: don't pay for embeddings again.
    const existing = await deps.documents.findByUrl(article.url)
    if (existing?.status === "ready" && existing.contentHash === hash) {
      return { url: article.url, status: "unchanged" }
    }

    const chunks = chunkMarkdown(article.markdown)
    if (chunks.length === 0) throw new Error(`Nothing to index: ${article.url}`)

    // The title and headings give each chunk its context.
    const embeddings = await deps.embed(
      chunks.map((c) => [article.title, c.headingPath, c.content].filter(Boolean).join("\n\n")),
    )

    await deps.documents.save(
      article,
      hash,
      chunks.map((chunk, i) => ({ ...chunk, embedding: embeddings[i] })),
    )
    return { url: article.url, status: "ingested", chunks: chunks.length }
  } catch (error) {
    await deps.documents.saveFailure(requested, error instanceof Error ? error.message : String(error))
    throw error
  }
}
