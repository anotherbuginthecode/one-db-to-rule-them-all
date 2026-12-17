export type DocumentSummary = {
  url: string
  title: string | null
  status: "pending" | "ready" | "failed"
  error: string | null
  chunks: number
}
