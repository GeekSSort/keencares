import { marked } from "marked"
import sanitizeHtml from "sanitize-html"

export type Heading = { id: string; text: string }

/** Removes tags until none are left (one pass can leave a tag made of the pieces around another). */
export function stripTags(html: string): string {
  let out = html
  for (let prev = ""; prev !== out; ) { prev = out; out = out.replace(/<[^<>]*>/g, "") }
  return out.replace(/[<>]/g, "")
}
const attr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const isOurs = (href: string) => {
  try { const h = new URL(href).hostname; return h === "keencares.com" || h.endsWith(".keencares.com") } catch { return false }
}

const idFor = (text: string) =>
  stripTags(text.toLowerCase()).replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-")

/** Markdown from the admin -> safe HTML, plus the h2 list for the table of contents. */
export function renderMarkdown(md: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = []
  const renderer = new marked.Renderer()
  renderer.heading = ({ tokens, depth }) => {
    const text = marked.Parser.parseInline(tokens)
    const id = idFor(text)
    if (depth === 2) headings.push({ id, text: stripTags(text) })
    return `<h${depth} id="${id}">${text}</h${depth}>`
  }
  renderer.image = ({ href, title, text }) =>
    `<img src="${attr(href)}" alt="${attr(text ?? "")}"${title ? ` title="${attr(title)}"` : ""} loading="lazy" />`
  renderer.link = ({ href, title, tokens }) => {
    const inner = marked.Parser.parseInline(tokens)
    const external = /^https?:\/\//.test(href) && !isOurs(href)
    return `<a href="${attr(href)}"${title ? ` title="${attr(title)}"` : ""}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${inner}</a>`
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
