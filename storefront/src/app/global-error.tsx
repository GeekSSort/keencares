"use client"

import { reportClientError } from "@lib/data/kc"
import { useEffect, useState } from "react"

/**
 * The last resort: it replaces the whole page (the root layout too) when even the layout fails, so it has no fonts,
 * providers or Tailwind theme to lean on. The language comes straight from the `kc_lang` cookie.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [bn, setBn] = useState(false)
  useEffect(() => {
    console.error(error)
    void reportClientError({ path: window.location.pathname, message: error.digest ? undefined : error.message, digest: error.digest })
    setBn(/(?:^|; )kc_lang=bn/.test(document.cookie))
  }, [error])

  const btn = { height: 48, padding: "0 28px", borderRadius: 999, border: 0, font: "700 16px system-ui, sans-serif", cursor: "pointer", display: "inline-flex", alignItems: "center", textDecoration: "none" } as const
  return (
    <html lang={bn ? "bn" : "en"}>
      <body style={{ margin: 0, background: "#FAF8F4", color: "#0E281A", font: "16px/1.5 system-ui, sans-serif" }}>
        <div role="alert" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 40, lineHeight: 1.1, margin: 0 }}>{bn ? "কিছু একটা সমস্যা হয়েছে" : "Something went wrong"}</h1>
          <p style={{ maxWidth: 420, color: "rgba(14,40,26,.7)" }}>
            {bn ? "পেজটি লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।" : "The page did not load. Check your connection and try again."}
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", marginTop: 16 }}>
            <button type="button" onClick={() => retry()} style={{ ...btn, background: "#0E281A", color: "#fff" }}>{bn ? "আবার চেষ্টা করুন" : "Try again"}</button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...btn, background: "#ECF3E1", color: "#0E281A" }}>{bn ? "হোম পেজে যান" : "Go to frontpage"}</a>
          </div>
        </div>
      </body>
    </html>
  )
}
