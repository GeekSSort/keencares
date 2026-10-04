import { MetadataRoute } from "next"
import { allowIndexing, getBaseURL } from "@lib/util/env"

// ?page= is deliberately NOT blocked: page 2, 3... of the store and category lists are the only links to most products
const PRIVATE = ["/*/cart", "/*/checkout", "/*/account", "/*/order", "/*/confirm", "/*/track", "/*?*sort="]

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
