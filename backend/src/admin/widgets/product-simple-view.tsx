import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

/**
 * Medusa's product page is about ten stacked cards. This shop has one sales channel, one shipping profile and, for most products, one
 * variant, so the cards for options, metadata, JSON, sales channels, shipping and attributes are hidden by default (`.kc-pd-simple`
 * in keencares.css) and the shop's own "Product page details" card sits right under the photos. "Show everything" brings them back.
 * Medusa has no slot for hiding a card, so the cards are found by the heading they carry.
 */
const ADVANCED = ["Options", "Metadata", "JSON", "Sales Channels", "Shipping configuration", "Attributes"]
const KEY = "kc-product-all"

const stored = () => { try { return localStorage.getItem(KEY) === "1" } catch { return false } }

const ProductSimpleView = () => {
  const [all, setAll] = useState(stored)

  useEffect(() => {
    document.documentElement.classList.toggle("kc-pd-simple", !all)
    try { localStorage.setItem(KEY, all ? "1" : "0") } catch { /* private window: the choice is just not remembered */ }
  }, [all])

  useEffect(() => {
    const cards = (name: string) => [...document.querySelectorAll("h2")]
      .filter((h) => h.textContent?.trim() === name)
      .map((h) => h.closest<HTMLElement>('[class*="shadow-elevation-card-rest"]'))
      .filter((c): c is HTMLElement => !!c)
    const mark = () => {
      for (const name of ADVANCED) for (const c of cards(name)) c.setAttribute("data-kc-adv", "1")
      // photos, then the shop's own details, then the variants (the page's flex column orders by `order`)
      for (const c of cards("Product page details")) c.style.order = "1"
      for (const c of cards("Variants")) c.style.order = "2"
    }
    mark()
    let frame = 0
    const watch = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(mark) })
    watch.observe(document.body, { childList: true, subtree: true })
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
      document.documentElement.classList.remove("kc-pd-simple")
      document.querySelectorAll("[data-kc-adv]").forEach((c) => c.removeAttribute("data-kc-adv"))
      for (const name of ["Product page details", "Variants"]) for (const c of cards(name)) c.style.order = ""
    }
  }, [])

  return (
    <div style={{ order: -1 }} className="flex items-center justify-between gap-3 rounded-lg bg-ui-bg-subtle px-4 py-2.5 shadow-borders-base max-md:flex-col max-md:items-stretch">
      <Text size="small" className="text-ui-fg-subtle">
        {all ? "Showing every setting, including the ones this shop does not use." : "Showing what this shop uses. Channels, shipping, options and the technical cards are hidden."}
      </Text>
      <Button size="small" variant="secondary" onClick={() => setAll((x) => !x)}>{all ? "Simple view" : "Show everything"}</Button>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.before" })
export default ProductSimpleView
