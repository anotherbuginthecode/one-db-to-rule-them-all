export const SEARCH_MODES = ["hybrid", "vector", "text"] as const

export type SearchMode = (typeof SEARCH_MODES)[number]

export type SearchResult = {
  url: string
  title: string
  headingPath: string
  content: string
  score: number // only meaningful for ordering results
}
