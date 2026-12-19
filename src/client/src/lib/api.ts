// The only place that talks to the backend.
export type DocumentSummary = {
  url: string
  title: string | null
  status: "pending" | "ready" | "failed"
  error: string | null
  chunks: number
}

export type IngestResult = { url: string; status: "ingested" | "unchanged"; chunks?: number }

export type Answer = {
  answer: string
  sources: { number: number; url: string; title: string; headingPath: string }[]
}

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(
    `/api${path}`,
    body && {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  )

  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    throw new Error(data?.error ?? "The API is not reachable. Is it running?")
  }
  return data
}

export const listDocuments = () => request<DocumentSummary[]>("/documents")
export const addDocument = (url: string) => request<IngestResult>("/documents", { url })
export const ask = (question: string) => request<Answer>("/ask", { question })

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))
