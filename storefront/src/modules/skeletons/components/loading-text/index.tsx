"use client"

import { useT } from "@lib/i18n/client"

/** What a screen reader hears while a skeleton is up. In the browser, so the skeleton itself never waits for the language cookie. */
export default function LoadingText() {
  const t = useT()
  return <span className="sr-only">{t("Loading…", "লোড হচ্ছে…")}</span>
}
