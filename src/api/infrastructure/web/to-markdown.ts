import { Readability } from "@mozilla/readability"
import { JSDOM, VirtualConsole } from "jsdom"
import TurndownService from "turndown"
import { gfm } from "turndown-plugin-gfm"
import type { ToMarkdown } from "../../application/ports"

const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" })
turndown.use(gfm) // tables

// Keep every <pre> as a code block, with its line breaks and language.
turndown.addRule("codeBlock", {
  filter: "pre",
  replacement: (_content, node) => {
    const element = node as unknown as Element
    const classes = `${element.className} ${element.querySelector("code")?.className ?? ""}`
    const language = classes.match(/language-([\w-]+)/)?.[1] ?? ""
    return `\n\n\`\`\`${language}\n${element.textContent?.trim()}\n\`\`\`\n\n`
  },
})

// Drop the little "#" links that sites put next to headings.
turndown.addRule("headingAnchor", {
  filter: (node) => node.nodeName === "A" && /^[#¶§]?$/.test(node.textContent?.trim() ?? "") && !node.querySelector("img"),
  replacement: () => "",
})

// We search text, so an image is only worth its description.
turndown.addRule("image", {
  filter: "img",
  replacement: (_content, node) => (node as unknown as Element).getAttribute("alt") ?? "",
})

export const toMarkdown: ToMarkdown = ({ html, url }) => {
  // A silent console: broken CSS on a page is not our problem. Scripts never run.
  const { window } = new JSDOM(html, { url, virtualConsole: new VirtualConsole() })

  // Readability drops menus, ads and footers, and keeps the article.
  const article = new Readability(window.document, { keepClasses: true }).parse()
  if (!article?.content) throw new Error(`No readable content found: ${url}`)

  return { title: article.title ?? "", markdown: turndown.turndown(article.content) }
}
