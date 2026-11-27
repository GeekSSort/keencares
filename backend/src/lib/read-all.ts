import { readAll } from "./order-feed"

/**
 * Reads every row, not the first N. A fixed `take: 5000` (or 2000, or 20000) stops without a word at its cap: past it the dashboard's stock
 * figures, the profit's cost prices, the month report and the purchase lists were quietly short, and the owner decided from them. These read
 * page by page until a page comes back short, and past a very high ceiling they throw instead of returning part of the list.
 * (Orders have their own reader, `readOrders` in `order-feed.ts`.)
 */
const CEILING = 200_000

/** `list` is a service call that takes `skip` and `take`, e.g. `(skip, take) => service.listPurchases(filter, { order: { bought_on: "ASC" }, skip, take })`. */
export const readRows = <T>(list: (skip: number, take: number) => Promise<T[]>, max = CEILING): Promise<T[]> => readAll(list, { pageSize: 1000, max, what: "rows" })

/** `query.graph` for every row: the same call, no `pagination` (it is set here, ordered by id so paging never repeats or skips a row). Returns `{ data }` like `graph`. */
export async function graphAll(query: { graph: (a: any) => Promise<{ data: any[] }> }, args: { entity: string; fields: string[]; filters?: unknown }, max = CEILING): Promise<{ data: any[] }> {
  const data = await readAll(async (skip, take) => (await query.graph({ ...args, pagination: { skip, take, order: { id: "ASC" } } })).data, { pageSize: 1000, max, what: args.entity })
  return { data }
}
