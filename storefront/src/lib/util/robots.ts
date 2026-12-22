import { PRIVATE_PATHS } from "./private-paths.ts"

/**
 * What the shop allows, in Cloudflare's Content-Signal words (contentsignals.org): shown in search results, yes; used as an answer in
 * AI search, yes; used to train AI models, no. A crawler that matches a NAMED group reads only that group and never the `*` group, so the
 * line has to be repeated in every group (it was only in the first, so the nine named AI bots never saw it).
 */
export const CONTENT_SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=no"

/** Answer-engine and AI crawlers, each welcome on public pages. Claude-SearchBot is Anthropic's search crawler. */
export const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"]

const group = (agents: string[]) =>
  [...agents.map((a) => `User-Agent: ${a}`), CONTENT_SIGNAL, "Allow: /", ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`)].join("\n")

/** The whole robots.txt. `indexing` is false on staging and any copy that must stay out of search (everything disallowed). */
export function robotsBody(base: string, indexing: boolean): string {
  // the pointers for agents and crawlers go in both modes; only the Allow/Disallow part changes
  const pointers = `Sitemap: ${base}/sitemap.xml\nAgentmap: ${base}/.well-known/ai-catalog.json`
  if (!indexing) return `User-Agent: *\n${CONTENT_SIGNAL}\nDisallow: /\n\n${pointers}\n`
  return [group(["*"]), group(AI_BOTS), pointers].join("\n\n") + "\n"
}
