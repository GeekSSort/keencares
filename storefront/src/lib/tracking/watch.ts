import type { Item } from "./events"
import { itemOfCard, listOfCard, trackCardOpen } from "./dom"
import { track } from "./track"

/**
 * Watches the page for what the shopper actually sees and taps, so no list, banner or question has to send its own events (plan 8.6):
 * - a product card (`data-track-item`) inside a list (`data-track-list`) that is at least half on screen for a second is "seen";
 *   seen cards are sent as view_item_list, one event per list, at most 30 items, once per card per page;
 * - a tap on a card's link is select_item (and the product page then knows the list it came from);
 * - a banner or slide marked `data-promo="<id>"` (`data-promo-name`, `data-promo-creative`, `data-promo-slot`) is view_promotion when
 *   seen and select_promotion when tapped;
 * - a `<details data-faq="<id>" data-faq-context="pdp|faq|home">` opened is faq_open.
 * New cards (Show more, a tab drawn later, infinite scroll) are picked up by a MutationObserver. Returns the clean-up.
 */
const SEEN_MS = 1000
const BATCH = 30

export function startWatchers(): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {}
  const sentCards = new WeakSet<Element>()
  const sentPromos = new WeakSet<Element>()
  const timers = new Map<Element, ReturnType<typeof setTimeout>>()
  const queue = new Map<string, { name: string; items: Item[] }>()
  let flushAt: ReturnType<typeof setTimeout> | null = null

  const flush = () => {
    flushAt = null
    queue.forEach(({ name, items }, id) => {
      for (let i = 0; i < items.length; i += BATCH) track("view_item_list", { ecommerce: { item_list_id: id, item_list_name: name, items: items.slice(i, i + BATCH) } })
    })
    queue.clear()
  }

  const seen = (el: Element) => {
    if (el.hasAttribute("data-promo")) {
      if (sentPromos.has(el)) return
      sentPromos.add(el)
      track("view_promotion", { ecommerce: promoOf(el) })
      return
    }
    if (sentCards.has(el)) return
    const item = itemOfCard(el)
    const list = listOfCard(el)
    if (!item || !list) return
    sentCards.add(el)
    const q = queue.get(list.item_list_id) || { name: list.item_list_name, items: [] }
    q.items.push({ ...item, ...list })
    queue.set(list.item_list_id, q)
    if (!flushAt) flushAt = setTimeout(flush, 800)
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const t = timers.get(e.target)
        if (e.isIntersecting && e.intersectionRatio >= 0.5) {
          if (!t) timers.set(e.target, setTimeout(() => { timers.delete(e.target); seen(e.target) }, SEEN_MS))
        } else if (t) {
          clearTimeout(t)
          timers.delete(e.target)
        }
      }
    },
    { threshold: [0, 0.5] }
  )

  const watch = (root: ParentNode) => {
    root.querySelectorAll("[data-track-list] [data-track-item], [data-promo]").forEach((el) => {
      if (!sentCards.has(el) && !sentPromos.has(el)) io.observe(el)
    })
  }
  watch(document)
  let pending = false
  const mo = new MutationObserver(() => {
    if (pending) return
    pending = true
    requestAnimationFrame(() => { pending = false; watch(document) })
  })
  mo.observe(document.body, { childList: true, subtree: true })

  const onClick = (e: MouseEvent) => {
    const el = e.target as Element | null
    if (!el?.closest) return
    const promo = el.closest("[data-promo]")
    if (promo && el.closest("a, button")) track("select_promotion", { ecommerce: promoOf(promo) })
    const link = el.closest("a[href]")
    if (link && link.closest("[data-track-list] [data-track-item]") && !el.closest("button")) trackCardOpen(link)
  }
  const onToggle = (e: Event) => {
    const d = e.target as HTMLDetailsElement
    if (!(d instanceof HTMLDetailsElement) || !d.open || !d.dataset.faq) return
    const ctx = d.dataset.faqContext
    track("faq_open", { question_id: d.dataset.faq, context: ctx === "faq" || ctx === "home" ? ctx : "pdp" })
  }
  document.addEventListener("click", onClick, true)
  document.addEventListener("toggle", onToggle, true)

  return () => {
    io.disconnect()
    mo.disconnect()
    timers.forEach(clearTimeout)
    if (flushAt) clearTimeout(flushAt)
    flush()
    document.removeEventListener("click", onClick, true)
    document.removeEventListener("toggle", onToggle, true)
  }
}

function promoOf(el: Element) {
  const id = el.getAttribute("data-promo") || "promo"
  return {
    promotion_id: id,
    promotion_name: el.getAttribute("data-promo-name") || id,
    creative_name: el.getAttribute("data-promo-creative") || "",
    creative_slot: el.getAttribute("data-promo-slot") || "",
  }
}
