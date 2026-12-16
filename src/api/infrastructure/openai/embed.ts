import OpenAI from "openai"
import type { Embed } from "../../application/ports"

// Created on first use, so importing this file doesn't require an API key.
let openai: OpenAI | undefined

export const embed: Embed = async (text) => {
  openai ??= new OpenAI() // reads OPENAI_API_KEY
  const response = await openai.embeddings.create({ model: "text-embedding-3-small", input: text })
  return response.data[0].embedding
}
