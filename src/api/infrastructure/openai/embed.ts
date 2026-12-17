import OpenAI from "openai"
import type { Embed } from "../../application/ports"

const BATCH = 100 // texts per request

// Created on first use, so importing this file doesn't require an API key.
let openai: OpenAI | undefined

export const embed: Embed = async (texts) => {
  openai ??= new OpenAI() // reads OPENAI_API_KEY
  const vectors: number[][] = []

  for (let i = 0; i < texts.length; i += BATCH) {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: texts.slice(i, i + BATCH),
    })
    vectors.push(...response.data.map((item) => item.embedding))
  }

  return vectors
}
