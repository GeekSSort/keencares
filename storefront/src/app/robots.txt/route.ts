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
  const body = !allowIndexing()
    ? "User-Agent: *\nDisallow: /\n"
    : [
        `User-Agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\n${PRIVATE_PATHS.map((p) => `Disallow: ${p}`).join("\n")}`,
        group(AI_BOTS),
        `Sitemap: ${getBaseURL()}/sitemap.xml`,
      ].join("\n\n") + "\n"
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
