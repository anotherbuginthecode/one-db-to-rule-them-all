import OpenAI from "openai"
import type { Complete } from "../../application/ports"

// Groq speaks the same API as OpenAI, so we reuse the library with another address.
let groq: OpenAI | undefined

export const complete: Complete = async ({ system, user }) => {
  groq ??= new OpenAI({ apiKey: process.env.GROQ_API_KEY, baseURL: "https://api.groq.com/openai/v1" })

  const response = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    temperature: 0.2, // stick to the sources
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  })

  const reply = response.choices[0]?.message.content
  if (!reply) throw new Error("Groq returned an empty reply")
  return reply
}
