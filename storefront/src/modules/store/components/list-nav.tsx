"use client"

import { useT } from "@lib/i18n/client"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTransition } from "react"

/**
 * Changes the list's URL params (sort, brand, page) and reports while the new products load.
 * `busy` is a thin bar across the top of the screen: render it anywhere in the component.
 */
export function useListNav() {
  const t = useT()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [pending, start] = useTransition()

  const go = (change: (p: URLSearchParams) => void, scroll = false) => {
    const params = new URLSearchParams(searchParams)
    change(params)
    start(() => router.push(`${pathname}${params.size ? `?${params}` : ""}`, { scroll }))
  }
  const busy = pending ? (
    <div role="status" className="fixed inset-x-0 top-0 z-[80] h-1 overflow-hidden bg-blk-lime">
      <div className="h-full w-1/3 bg-blk-green motion-safe:animate-[kc-list-busy_1s_ease-in-out_infinite]" />
      <span className="sr-only">{t("Loading products", "পণ্য লোড হচ্ছে")}</span>
    </div>
  ) : null
  return { go, busy, pending }
}
