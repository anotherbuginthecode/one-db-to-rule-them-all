import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MAX_INPUT_TOKENS } from "./provider.js";

export type Chunk = {
  ordinal: number;
  heading: string | null;
  text: string;
};

export async function chunkDocument(
  source: string,
  markdown: boolean,
  countTokens: (text: string) => number,
) {
  const chunks: Chunk[] = [];
  const sections: { heading: string | null; text: string }[] = [];
  let title: string | null = null;
  let doi: string | null = null;
  let heading: string | null = null;
  let preamble = true;
  let sectionLines: string[] = [];

  function flush() {
    const text = sectionLines.join("\n").trim();
    sectionLines = [];
    if (text) sections.push({ heading, text });
  }

  for (const line of source.split(/\r\n|\n|\r/)) {
    const section = markdown ? /^(#{1,6})[ \t]+(.+)$/.exec(line) : null;
    if (section) {
      flush();
      if (preamble && section[1] === "#" && title === null) {
        title = section[2].trim();
      } else {
        heading = section[2].trim();
        preamble = false;
      }
      continue;
    }

    if (markdown && preamble) {
      const field = /^- \*\*(Authors|Publication|DOI|Source license|Corpus format):\*\*(.*)$/.exec(line);
      if (field) {
        if (field[1] === "DOI") doi = /\[(10\.[^\]]+)\]/.exec(field[2])?.[1] ?? null;
        continue;
      }
    }

    sectionLines.push(line);
  }

  flush();
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: MAX_INPUT_TOKENS,
    chunkOverlap: 0,
    lengthFunction: countTokens,
    separators: ["\n\n", "\n", " "],
  });
  for (const section of sections) {
    for (const text of await splitter.splitText(section.text)) {
      if (countTokens(text) > MAX_INPUT_TOKENS) {
        throw new Error("An unbroken part of the text exceeds the token limit");
      }
      chunks.push({ ordinal: chunks.length, heading: section.heading, text });
    }
  }

  if (chunks.length === 0) throw new Error("The document contains no text to ingest");

  return { title, doi, chunks };
}
