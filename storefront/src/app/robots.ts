import { MetadataRoute } from "next"
import { allowIndexing, getBaseURL } from "@lib/util/env"
import { PRIVATE_PATHS } from "@lib/util/private-paths"

const PRIVATE = PRIVATE_PATHS

export default function robots(): MetadataRoute.Robots {
  const base = getBaseURL()
  if (!allowIndexing()) return { rules: [{ userAgent: "*", disallow: "/" }] }
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // answer-engine and AI crawlers: explicitly welcome on public pages
      { userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"], allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
