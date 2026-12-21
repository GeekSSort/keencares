import { itemsValue, CURRENCY, type AddMethod, type Item } from "./events"
import { lineItem, lineItems } from "./item"
import { lastList, rememberList, setLastList, track } from "./track"

/**
 * Lists and cards are marked in the page instead of being passed down as props: a product list wraps its cards in an element with
 * `data-track-list="<id>"` and `data-track-list-name="<name>"` (ids from plan 8.6: home_trending, cat_<handle>, pdp_related...), and each
 * card carries `data-track-item` (its item as JSON, lib/tracking/item.ts cardData). The list watcher in the Analytics component sends
 * view_item_list and select_item from them; an Add button reads its own card here.
 */

export function itemOfCard(el: Element | null): Item | null {
  const raw = el?.closest("[data-track-item]")?.getAttribute("data-track-item")
  if (!raw) return null
  try { return JSON.parse(raw) as Item } catch { return null }
}

/** The list a card sits in and its place in it (0-based), or nothing outside a list. */
export function listOfCard(el: Element | null): { item_list_id: string; item_list_name: string; index?: number } | undefined {
  const card = el?.closest("[data-track-item]")
  const list = card?.closest("[data-track-list]")
  if (!list || !card) return undefined
  const cards = Array.from(list.querySelectorAll("[data-track-item]"))
  const index = cards.indexOf(card)
  return { item_list_id: list.getAttribute("data-track-list")!, item_list_name: list.getAttribute("data-track-list-name") || list.getAttribute("data-track-list")!, ...(index >= 0 ? { index } : {}) }
}

/** Items of one list, in order (the visible ones only: a closed tab's cards are left out). */
export function listItems(list: Element): Item[] {
  const id = list.getAttribute("data-track-list")!
  const name = list.getAttribute("data-track-list-name") || id
  const seen = new Set<string>()
  const out: Item[] = []
  Array.from(list.querySelectorAll("[data-track-item]")).forEach((card, index) => {
    const i = itemOfCard(card)
    if (!i || seen.has(i.item_id) || !(card as HTMLElement).offsetParent) return
    seen.add(i.item_id)
    out.push({ ...i, item_list_id: id, item_list_name: name, index })
  })
  return out
}

/** One add_to_cart for everything one tap put in the bag (plan 8.5): only after the server said yes. */
export function trackAdded(items: Item[], method: AddMethod) {
  const list = items.filter(Boolean)
  if (!list.length) return
  rememberList(list)
  track("add_to_cart", { add_method: method, ecommerce: { currency: CURRENCY, value: itemsValue(list), items: list } })
}

/** The Add button on a product card: its card's item, in its list, one piece. */
export function trackCardAdd(button: Element, fallback: { variantId: string; title: string }) {
  const base = itemOfCard(button) || { item_id: fallback.variantId, item_name: fallback.title, price: 0, quantity: 1 }
  const item: Item = { ...base, item_id: fallback.variantId, quantity: 1, ...(listOfCard(button) || {}) }
  trackAdded([item], "list")
}

/** A click on a card's link: select_item, and the product page then knows which list the shopper came from. */
export function trackCardOpen(link: Element) {
  const item = itemOfCard(link)
  const list = listOfCard(link)
  if (!item || !list) return
  setLastList(list)
  track("select_item", { ecommerce: { item_list_id: list.item_list_id, item_list_name: list.item_list_name, items: [{ ...item, ...list }] } })
}

export { lastList }

type CartLine = Parameters<typeof lineItem>[0]

/** A bag line's quantity changed (stepper or remove), once the server took it: the extra pieces are an add_to_cart (cart_qty), fewer
 * a remove_from_cart, each with only the difference as its quantity (plan 8.5). */
export function trackQtyChange(line: CartLine, delta: number) {
  if (!delta) return
  const item = lineItem(line, Math.abs(delta))
  if (!item) return
  if (delta > 0) trackAdded([item], "cart_qty")
  else track("remove_from_cart", { ecommerce: { currency: CURRENCY, value: itemsValue([item]), items: [item] } })
}

/** The bag was looked at (Bag page, or the drawer opened). `freeOver` 0 = no free-delivery amount. */
export function trackViewCart(lines: CartLine[] | null | undefined, freeOver: number) {
  const items = lineItems(lines)
  if (!items.length) return
  const value = itemsValue(items)
  track("view_cart", { free_shipping_gap: freeOver > 0 ? Math.max(0, Math.round(freeOver - value)) : 0, ecommerce: { currency: CURRENCY, value, items } })
}
