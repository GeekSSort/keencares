import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * The one way the shop reads a list of orders. Before this, about a dozen places each asked for
 * `take: 5000` or `take: 10000` and filtered in memory, which stops silently at the cap: past it the Dues list
 * lost its newest credit sales, the CRM its oldest customers, and a report its last days, with no error anywhere.
 *
 * readOrders() reads page by page until there is nothing left, and past `max` it throws instead of returning
 * a partial list. Pass `filters` with a date window wherever the page only needs recent orders; the reader
 * makes the cap safe, the window keeps it cheap.
 */
const PAGE = 1000
/** Far above anything the shop will see on one server; reaching it means it is time for a summary table. */
const MAX = 200_000

/** Reads every row `page` returns, `pageSize` at a time. Throws past `max` rows rather than returning part of the list. */
export async function readAll<T>(page: (skip: number, take: number) => Promise<T[]>, opts: { pageSize?: number; max?: number; what?: string } = {}): Promise<T[]> {
  const { pageSize = PAGE, max = MAX, what = "orders" } = opts
  const out: T[] = []
  for (let skip = 0; ; skip += pageSize) {
    const rows = await page(skip, pageSize)
    out.push(...rows)
    if (out.length > max) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `More than ${max} ${what} match this request. It needs a narrower window or a summary table.`)
    if (rows.length < pageSize) return out
  }
}

export type OrderRead = {
  fields: string[]
  filters?: Record<string, unknown>
  /** by created_at; ties are broken by id, so paging never repeats or skips an order */
  order?: "ASC" | "DESC"
  max?: number
}

export async function readOrders(container: MedusaContainer, q: OrderRead): Promise<any[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const dir = q.order || "DESC"
  return readAll(
    async (skip, take) => (await query.graph({ entity: "order", fields: q.fields, filters: (q.filters || {}) as any, pagination: { skip, take, order: { created_at: dir, id: dir } } })).data as any[],
    { max: q.max },
  )
}

/**
 * Orders that are still open (Medusa's status "pending": not delivered, not cancelled) but older than `before`, up to a year back. The order desk, the
 * dashboard's "waiting" counts and the courier sync used to look back a fixed 30 or 45 days, so an order nobody confirmed, a parcel never shipped or one
 * lost in transit vanished from the desk, and stopped being checked, on the day after: the ones that most need someone to look.
 */
export function readOldOpenOrders(container: MedusaContainer, before: Date, fields: string[]): Promise<any[]> {
  const earliest = new Date(before.getTime() - 335 * 86_400_000)
  return readOrders(container, { fields, filters: { status: "pending", created_at: { $lt: before, $gte: earliest } } })
}
