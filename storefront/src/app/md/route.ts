import TurndownService from "turndown"
import { getBaseURL } from "@lib/util/env"
import { markdownEligible } from "@lib/util/markdown-negotiation"
import { PRIVATE_PATHS } from "@lib/util/private-paths"

/**
 * Markdown for agents. proxy.ts sends a request with "Accept: text/markdown" here with the page's path in the x-md-path header (or ?p=); this
 * fetches the page's own HTML (from this same server) and returns its main content as Markdown. Browsers never come here.
 */
export async function GET(req: Request) {
  const p = req.headers.get("x-md-path") || new URL(req.url).searchParams.get("p") || "/"
  if (!p.startsWith("/") || p.startsWith("//") || !markdownEligible(p.split("?")[0], PRIVATE_PATHS)) return new Response("Not available as Markdown", { status: 406 })

  const res = await fetch(`http://127.0.0.1:${process.env.PORT || 8000}${p}`, { headers: { accept: "text/html", "user-agent": "keencares-markdown" }, redirect: "manual", cache: "no-store" })
  if (res.status >= 300) return new Response(`Not available as Markdown (the page answered ${res.status})`, { status: res.status >= 400 ? res.status : 406 })
  const html = await res.text()

  const base = getBaseURL()
  // &amp; last, so "&amp;lt;" stays "&lt;" (decoding it first would turn it into "<")
  const unescape = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&(#x27|#39);/g, "'").replace(/&amp;/g, "&")
  const title = unescape((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "KeenCares").replace(/\s+/g, " ").trim())
  const main = html.match(/<main[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? html

  const td = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", codeBlockStyle: "fenced" })
  const DROP = new Set(["script", "style", "svg", "noscript", "button", "form", "iframe", "template", "nav"])
  td.remove((n) => DROP.has(n.nodeName.toLowerCase()))
  // links and pictures point at the full address, so the text still makes sense away from the site
  td.addRule("absoluteLinks", {
    filter: (n) => n.nodeName === "A" && !!n.getAttribute("href"),
    replacement: (content, n) => {
      const href = (n as HTMLElement).getAttribute("href") || ""
      const abs = href.startsWith("/") ? base + href : href
      const text = content.trim()
      return text && /^(https?:|mailto:|tel:)/i.test(abs) ? `[${text}](${abs})` : text
    },
  })
  td.addRule("images", { filter: "img", replacement: (_c, n) => { const alt = ((n as HTMLElement).getAttribute("alt") || "").trim(); return alt ? `(${alt})` : "" } })

  const md = `# ${title}\n\nSource: ${base}${p}\n\n${td.turndown(main).replace(/\n{3,}/g, "\n\n").trim()}\n`
  return new Response(md, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "x-markdown-tokens": String(Math.ceil(md.length / 4)),
      vary: "Accept",
      "cache-control": "public, max-age=300",
      "x-robots-tag": "noindex",
    },
  })
}
