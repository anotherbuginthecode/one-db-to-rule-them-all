// Cuts a Markdown page into small pieces for search.
export type Chunk = { position: number; headingPath: string; content: string }

// Sizes are in characters. In English, 4 characters are roughly 1 token.
const MAX_SIZE = 2000 // about 500 tokens
const OVERLAP = 200 // about 50 tokens

export function chunkMarkdown(markdown: string, maxSize = MAX_SIZE, overlap = OVERLAP): Chunk[] {
  const chunks: Chunk[] = []

  for (const { headingPath, blocks } of splitSections(markdown)) {
    for (const content of pack(blocks.flatMap((b) => shrink(b, maxSize)), maxSize, overlap)) {
      chunks.push({ position: chunks.length, headingPath, content })
    }
  }

  return chunks
}

// A section is the text under one heading. A block is a paragraph, list, table or code block.
function splitSections(markdown: string) {
  const sections: { headingPath: string; blocks: string[] }[] = []
  const headings: { level: number; title: string }[] = []
  let blocks: string[] = []
  let lines: string[] = []
  let inCode = false

  const endBlock = () => {
    if (lines.length) blocks.push(lines.join("\n"))
    lines = []
  }
  const endSection = () => {
    endBlock()
    if (blocks.length) sections.push({ headingPath: headings.map((h) => h.title).join(" > "), blocks })
    blocks = []
  }

  for (const line of markdown.split("\n")) {
    const isFence = line.trimStart().startsWith("```")
    // Inside code, "#" is a comment and an empty line doesn't end the block.
    const heading = inCode ? null : line.match(/^(#{1,6})\s+(.*)/)

    if (isFence) inCode = !inCode

    if (heading) {
      endSection()
      const level = heading[1].length
      while (headings.length && headings[headings.length - 1].level >= level) headings.pop()
      headings.push({ level, title: heading[2].trim() })
    } else if (!inCode && line.trim() === "") {
      endBlock()
    } else {
      lines.push(line)
    }
  }

  endSection()
  return sections
}

// Cuts a block that is too big: by lines, then by words.
function shrink(block: string, maxSize: number): string[] {
  if (block.length <= maxSize) return [block]

  // Each piece of a code block gets its own fences, so it stays valid Markdown.
  const lines = block.split("\n")
  if (lines[0].startsWith("```")) {
    const open = lines[0]
    const body = lines.slice(1, -1).join("\n")
    return splitText(body, maxSize - open.length - 5).map((part) => `${open}\n${part}\n\`\`\``)
  }

  return splitText(block, maxSize)
}

function splitText(text: string, maxSize: number): string[] {
  const parts: string[] = []
  let rest = text

  while (rest.length > maxSize) {
    let cut = rest.lastIndexOf("\n", maxSize)
    if (cut <= 0) cut = rest.lastIndexOf(" ", maxSize)
    if (cut <= 0) cut = maxSize // one giant word
    parts.push(rest.slice(0, cut))
    rest = rest.slice(cut).replace(/^[ \n]/, "")
  }

  if (rest) parts.push(rest)
  return parts
}

// Fills each chunk with as many blocks as fit.
function pack(blocks: string[], maxSize: number, overlap: number): string[] {
  const chunks: string[] = []
  let current: string[] = []
  const size = (list: string[]) => list.join("\n\n").length

  for (const block of blocks) {
    if (current.length && size([...current, block]) > maxSize) {
      chunks.push(current.join("\n\n"))

      // Overlap: repeat the last block if it is short, to keep some context.
      const last = current[current.length - 1]
      current = last.length <= overlap && size([last, block]) <= maxSize ? [last] : []
    }
    current.push(block)
  }

  if (current.length) chunks.push(current.join("\n\n"))
  return chunks
}
