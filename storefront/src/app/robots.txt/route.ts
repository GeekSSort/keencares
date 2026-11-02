import { allowIndexing, getBaseURL } from "@lib/util/env"
import { PRIVATE_PATHS } from "@lib/util/private-paths"

// answer-engine and AI crawlers: explicitly welcome on public pages
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"]

const group = (agents: string[]) =>
  [...agents.map((a) => `User-Agent: ${a}`), "Allow: /", ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`)].join("\n")

/**
 * robots.txt as a route, not app/robots.ts: Next's robots helper cannot write the Content-Signal line.
 * Content-Signal (contentsignals.org) says what the shop allows: shown in search results and used as an
 * answer in AI search, yes; used to train AI models, no.
 */
export function GET() {
  const base = getBaseURL()
  // the pointers for agents and crawlers go in both modes; only the Allow/Disallow part changes
  const pointers = `Sitemap: ${base}/sitemap.xml\nAgentmap: ${base}/.well-known/ai-catalog.json`
  const body = !allowIndexing()
    ? `User-Agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nDisallow: /\n\n${pointers}\n`
    : [
        `User-Agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\n${PRIVATE_PATHS.map((p) => `Disallow: ${p}`).join("\n")}`,
        group(AI_BOTS),
        pointers,
      ].join("\n\n") + "\n"
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
