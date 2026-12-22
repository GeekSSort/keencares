import { CARDS_MAX, aisleIds, getHome, inStock, intimateIds, listCards, listCategories, listProducts, priceOf, type CardProduct, type Category, type Product } from './api'

/** The newest products that may stand in a mixed row (the website's `isShowable`). One request feeds Home's rows, the search screen and an empty bag. */
export const newest = () => listCards().then((r) => r.products.filter((p) => p.showable) as Product[])

/** Every product in the shop, one page after the other so a busy shop is not asked for all of them at once. Kept for a minute; stops at 2,000. */
let all: { t: number; list: Promise<CardProduct[]> } | null = null
const everything = () => {
  if (all && Date.now() - all.t < 60_000) return all.list
  const list = (async () => {
    const out: CardProduct[] = []
    for (let at = 0; at < 2000; at += CARDS_MAX) {
      const r = await listCards(at)
      out.push(...r.products)
      if (at + r.got >= r.count || !r.got) break
    }
    return out
  })()
  all = { t: Date.now(), list }
  list.catch(() => { all = null }) // a failure is not kept: the next one asks again
  return list
}
/** What may be bought now with a real saving, the biggest saving first. */
const saving = (p: Product) => { const { now, was } = priceOf(p.variants?.[0]); return was > now && inStock(p.variants?.[0]) ? (was - now) / was : 0 }
const onSale = () => everything().then((list) => list.filter((p) => p.showable && saving(p) > 0).sort((x, y) => saving(y) - saving(x)) as Product[])
export const saleRow = () => onSale().then((list) => list.slice(0, 12))

/** The lists that are not a category, by their address. */
export const LISTS: Record<string, string> = { all: 'Everything', sale: 'On sale', winter: 'Winter care' }
export const PAGE = 60
export type Page = { products: Product[]; count: number; category?: Category; /** what the server has given so far, before anything was hidden */ seen: number }
/** One page of a list or a category (its subcategories' products too, as on the website). Intimate products stay out of the mixed lists. */
export async function pageOf(handle: string, offset = 0): Promise<Page> {
  if (handle === 'sale') {
    const products = await onSale()
    return { products, count: products.length, seen: products.length }
  }
  if (handle === 'all') {
    const r = await listCards(offset, PAGE)
    return { products: r.products.filter((p) => !p.intimate), count: r.count, seen: offset + r.got }
  }
  const page = { limit: PAGE, offset, order: '-created_at' }
  if (handle === 'winter') {
    const tag = (await getHome()).winter_tag_id
    if (!tag) return { products: [], count: 0, seen: 0 }
    const [r, hide] = await Promise.all([listProducts({ ...page, tag_id: tag }), intimateIds()])
    return { products: r.products.filter((p) => !hide.has(p.id)), count: r.count, seen: offset + r.products.length }
  }
  const category = (await listCategories()).find((c) => c.handle === handle)
  if (!category) return { products: [], count: 0, seen: 0 }
  const r = await listProducts({ ...page, category_id: aisleIds(category) })
  return { products: r.products, count: r.count, category, seen: offset + r.products.length }
}
