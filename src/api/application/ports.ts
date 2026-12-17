// What the use cases need from the outside world. Infrastructure provides it.
import type { Chunk } from "../domain/chunk"
import type { DocumentSummary } from "../domain/document"
import type { Article, Page } from "../domain/page"
import type { SearchMode, SearchResult } from "../domain/search"

export type FetchPage = (url: URL) => Promise<Page>

export type ToMarkdown = (page: Page) => { title: string; markdown: string }

// Returns one vector per text, in the same order.
export type Embed = (texts: string[]) => Promise<number[][]>

export type DocumentRepository = {
  findByUrl(url: string): Promise<{ status: string; contentHash: string | null } | null>
  // Replaces the page and all its chunks, all or nothing.
  save(
    article: Article,
    contentHash: string,
    chunks: (Chunk & { embedding: number[] })[],
  ): Promise<void>
  saveFailure(url: string, error: string): Promise<void>
  list(): Promise<DocumentSummary[]>
}

export type FindChunks = (query: {
  text: string
  embedding: number[] | null // null in "text" mode
  mode: SearchMode
  limit: number
}) => Promise<SearchResult[]>

// Sends instructions and a message to an LLM and returns its reply.
export type Complete = (prompt: { system: string; user: string }) => Promise<string>
