import type { Metadata } from "next"
import { notFound } from "next/navigation"

// the page that is drawn says "Page not found"; without this the tab keeps the home page's title
export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } }

/**
 * Any address that no page answers. Without this, Next showed the bare root "not found" (no header, no tab bar, one link and nothing to look
 * at); sending it through `notFound()` here makes it use the shop's own not-found page, inside the shop layout, with products to look at.
 * Specific routes always win over a catch-all, so this only sees addresses nothing else matches. The status stays 404.
 */
export default function NoSuchPage(): never {
  notFound()
}
