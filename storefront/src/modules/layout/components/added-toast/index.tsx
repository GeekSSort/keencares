"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

const SHOW_MS = 5000

/**
 * Phones: after a product is really in the bag (`kc:cart-added`, fired only once the server said yes), a slim bar above the tab dock says so and
 * offers **Checkout** straight away, so a shopper who wants just that product skips the Bag screen (four screens to an order become three).
 * Gone after 5 s, on a new page, or when closed. Not on product pages (their own bar has Buy now) or on the bag and checkout themselves.
 */
export default function AddedToast() {
  const t = useT()
  const path = usePathname() || ""
  const [shownAt, setShownAt] = useState(0)

  useEffect(() => {
    const on = () => {
      if (window.matchMedia("(min-width: 1024px)").matches) return
      setShownAt(Date.now())
    }
    window.addEventListener("kc:cart-added", on)
    return () => window.removeEventListener("kc:cart-added", on)
  }, [])
  useEffect(() => {
    if (!shownAt) return
    const id = setTimeout(() => setShownAt(0), SHOW_MS)
    return () => clearTimeout(id)
  }, [shownAt])
  // a new page closes it
  useEffect(() => setShownAt(0), [path])

  if (!shownAt || /\/(products|cart|checkout)(\/|$)/.test(path)) return null
  return (
    <div
      key={shownAt}
      role="status"
      className="kc-light fixed inset-x-3 bottom-[calc(var(--kc-tab)+env(safe-area-inset-bottom)+8px)] z-40 flex items-center gap-2 rounded-2xl bg-blk-ink py-1.5 pl-4 pr-1.5 text-white shadow-[0_8px_24px_rgba(14,40,26,0.3)] motion-safe:animate-kc-fade-up small:hidden"
      data-testid="added-toast"
    >
      <Icon name="check" size={18} className="shrink-0 text-blk-lime" />
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{t("Added to your bag", "ব্যাগে যোগ হয়েছে")}</span>
      <LocalizedClientLink href="/cart" className="flex h-11 shrink-0 items-center rounded-full px-3 text-[14px] font-semibold text-white/85 underline underline-offset-4">
        {t("Bag", "ব্যাগ")}
      </LocalizedClientLink>
      <LocalizedClientLink href="/checkout" className="flex h-11 shrink-0 items-center gap-1 rounded-full bg-blk-lime px-4 text-[14px] font-bold text-blk-ink" data-testid="added-toast-checkout">
        {t("Checkout", "চেকআউট")} <Icon name="forward" size={16} className="shrink-0" />
      </LocalizedClientLink>
      <button type="button" onClick={() => setShownAt(0)} aria-label={t("Close", "বন্ধ করুন")} className="flex h-11 w-9 shrink-0 items-center justify-center text-white/70">
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}
