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
export async function readAll<T>(page: (skip: number, take: number) => Promise<T[]>, opts: { pageSize?: number; max?: number } = {}): Promise<T[]> {
  const { pageSize = PAGE, max = MAX } = opts
  const out: T[] = []
  for (let skip = 0; ; skip += pageSize) {
    const rows = await page(skip, pageSize)
    out.push(...rows)
    if (out.length > max) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `More than ${max} orders match this request. It needs a narrower date window or a summary table.`)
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
