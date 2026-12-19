import { useState, type FormEvent } from "react"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ask, messageOf, type Answer } from "@/lib/api"

type Message = { question: string; reply?: Answer; error?: string }

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [question, setQuestion] = useState("")
  const waiting = messages.some((m) => !m.reply && !m.error)

  async function send(event: FormEvent) {
    event.preventDefault()
    const text = question.trim()
    if (!text || waiting) return

    const index = messages.length
    setMessages([...messages, { question: text }])
    setQuestion("")

    const update = (change: Partial<Message>) =>
      setMessages((all) => all.map((m, i) => (i === index ? { ...m, ...change } : m)))

    try {
      update({ reply: await ask(text) })
    } catch (e) {
      update({ error: messageOf(e) })
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Answers come from your saved pages. Each question is answered on its own, without memory of the previous ones.
      </p>

      {messages.map((message, i) => (
        <div key={i} className="space-y-2">
          <p className="bg-primary text-primary-foreground ml-auto w-fit max-w-[85%] rounded-lg px-3 py-2 text-sm">
            {message.question}
          </p>
          <Card>
            <CardContent className="space-y-3 text-sm">
              {message.error ? (
                <p className="text-destructive">{message.error}</p>
              ) : !message.reply ? (
                <p className="text-muted-foreground animate-pulse">Searching your pages...</p>
              ) : (
                <>
                  <div className="space-y-2 overflow-x-auto [&_a]:underline [&_code]:font-mono [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:bg-muted [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:p-3 [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2 [&_ul]:list-disc [&_ul]:pl-5">
                    <Markdown remarkPlugins={[remarkGfm]}>{message.reply.answer}</Markdown>
                  </div>
                  {message.reply.sources.length > 0 && (
                    <ul className="text-muted-foreground border-t pt-2">
                      {message.reply.sources.map((source) => (
                        <li key={source.number}>
                          [{source.number}]{" "}
                          <a href={source.url} target="_blank" rel="noreferrer" className="hover:underline">
                            {source.title}
                            {source.headingPath && ` > ${source.headingPath}`}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ))}

      <form onSubmit={send} className="flex gap-2">
        <Input placeholder="Ask something about your pages" aria-label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} />
        <Button type="submit" disabled={waiting || !question.trim()}>Ask</Button>
      </form>
    </div>
  )
}
