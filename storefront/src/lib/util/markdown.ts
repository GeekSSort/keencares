import { marked } from "marked"
import sanitizeHtml from "sanitize-html"

export type Heading = { id: string; text: string }

const idFor = (text: string) =>
  text.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-")

/** Markdown from the admin -> safe HTML, plus the h2 list for the table of contents. */
export function renderMarkdown(md: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = []
  const renderer = new marked.Renderer()
  renderer.heading = ({ tokens, depth }) => {
    const text = marked.Parser.parseInline(tokens)
    const id = idFor(text)
    if (depth === 2) headings.push({ id, text: text.replace(/<[^>]+>/g, "") })
    return `<h${depth} id="${id}">${text}</h${depth}>`
  }
  renderer.image = ({ href, title, text }) =>
    `<img src="${href}" alt="${text ?? ""}"${title ? ` title="${title}"` : ""} loading="lazy" />`
  renderer.link = ({ href, title, tokens }) => {
    const inner = marked.Parser.parseInline(tokens)
    const external = /^https?:\/\//.test(href) && !href.includes("keencares.com")
    return `<a href="${href}"${title ? ` title="${title}"` : ""}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${inner}</a>`
  }

  const raw = marked.parse(md || "", { renderer, async: false }) as string
  const html = sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "h3", "h4"]),
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "loading"],
      h1: ["id"], h2: ["id"], h3: ["id"], h4: ["id"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
  })
  return { html, headings }
}
