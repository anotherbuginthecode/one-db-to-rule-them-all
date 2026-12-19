import { useEffect, useState, type FormEvent } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { addDocument, listDocuments, messageOf, type DocumentSummary } from "@/lib/api"

type Progress = { link: string; state: "waiting" | "working" | "ingested" | "unchanged" | "failed"; detail?: string }

export function Pages() {
  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [link, setLink] = useState("")
  const [links, setLinks] = useState("")
  const [progress, setProgress] = useState<Progress[]>([])
  const [seconds, setSeconds] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const refresh = () =>
    listDocuments().then(
      (list) => {
        setDocuments(list)
        setError("")
      },
      (e) => setError(messageOf(e)),
    )

  useEffect(() => {
    refresh()
  }, [])

  // One link after the other, while the browser waits. This is what pg-boss will replace.
  async function ingest(list: string[]) {
    setBusy(true)
    setSeconds(undefined)
    setProgress(list.map((link) => ({ link, state: "waiting" })))
    const started = performance.now()

    const update = (i: number, change: Partial<Progress>) =>
      setProgress((rows) => rows.map((row, j) => (j === i ? { ...row, ...change } : row)))

    for (const [i, link] of list.entries()) {
      update(i, { state: "working" })
      try {
        const result = await addDocument(link)
        update(i, { state: result.status })
      } catch (e) {
        update(i, { state: "failed", detail: messageOf(e) })
      }
      await refresh()
    }

    setSeconds((performance.now() - started) / 1000)
    setBusy(false)
  }

  function addOne(event: FormEvent) {
    event.preventDefault()
    ingest([link.trim()])
  }

  function addMany(event: FormEvent) {
    event.preventDefault()
    const lines = links.split("\n").map((line) => line.trim())
    ingest([...new Set(lines.filter(Boolean))])
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add one page</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={addOne} className="flex gap-2">
            <Input type="url" required placeholder="https://example.com/article" aria-label="Page link" value={link} onChange={(e) => setLink(e.target.value)} />
            <Button type="submit" disabled={busy}>Add</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add many pages</CardTitle>
          <CardDescription>One link per line. They are processed one at a time, so keep this tab open.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={addMany} className="space-y-2">
            <Textarea rows={6} required aria-label="Page links" value={links} onChange={(e) => setLinks(e.target.value)} />
            <Button type="submit" disabled={busy || !links.trim()}>Add all</Button>
          </form>
        </CardContent>
      </Card>

      {progress.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Progress</CardTitle>
            <CardDescription>
              {seconds === undefined ? "Working..." : `${progress.length} links in ${seconds.toFixed(1)} s`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {progress.map((row) => (
              <div key={row.link} className="flex items-start gap-2 text-sm">
                <Badge variant={row.state === "failed" ? "destructive" : "secondary"}>{row.state}</Badge>
                <div className="min-w-0 break-all">
                  {row.link}
                  {row.detail && <p className="text-destructive">{row.detail}</p>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Saved pages ({documents.length})</CardTitle>
          {error && <CardDescription className="text-destructive">{error}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-3">
          {documents.map((document) => (
            <div key={document.url} className="flex items-start gap-2 text-sm">
              <Badge variant={document.status === "failed" ? "destructive" : "secondary"}>{document.status}</Badge>
              <div className="min-w-0">
                <a href={document.url} target="_blank" rel="noreferrer" className="font-medium break-all hover:underline">
                  {document.title || document.url}
                </a>
                <p className="text-muted-foreground">{document.error ?? `${document.chunks} chunks`}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
