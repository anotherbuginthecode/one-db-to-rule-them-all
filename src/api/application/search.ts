import type { SearchMode, SearchResult } from "../domain/search"
import type { Embed, FindChunks } from "./ports"

type Deps = { embed: Embed; findChunks: FindChunks }

export async function search(
  text: string,
  { mode = "hybrid", limit = 5 }: { mode?: SearchMode; limit?: number },
  { embed, findChunks }: Deps,
): Promise<SearchResult[]> {
  // Keyword search needs no embedding, so it costs nothing.
  const embedding = mode === "text" ? null : (await embed([text]))[0]

  return findChunks({ text, embedding, mode, limit })
}
