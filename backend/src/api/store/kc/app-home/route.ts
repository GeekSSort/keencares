import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { liveBanners } from "../../../../lib/banners"
import { getDisplay } from "../../../../lib/display-settings"
import { websiteShows } from "../../../../lib/website"

const safe = async <T>(run: () => Promise<T>, empty: T): Promise<T> => run().catch(() => empty)

/**
 * GET /store/kc/app-home — everything the phone app's first screen needs in one round trip instead of six: the live banners,
 * the top-level categories (each with one product photo, as the app shows them), the id of the `winter` product tag and the
 * Bangladesh region. A part that fails comes back empty; the rest still answers. Products are loaded by the app as before.
 * Each category carries its subcategories' ids (`children`), because the shop files products under them and a category's
 * shelf shows them too, as on the website; and `display` says whether the "% off" sticker is switched on (Shop settings).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [banners, categories, tags, regions, display] = await Promise.all([
    safe(() => liveBanners(req.scope), []),
    safe(async () => {
      const { data } = await query.graph({ entity: "product_category", fields: ["id", "name", "handle", "description", "rank", "parent_category_id"], pagination: { take: 100 } })
      const top = (data as any[]).filter((c) => !c.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      return Promise.all(top.map(async (c) => {
        const children = (data as any[]).filter((x) => x.parent_category_id === c.id).map((x) => x.id as string)
        const image = await safe(async () => {
          const { data: ps } = await query.graph({ entity: "product", fields: ["id", "thumbnail", "sales_channels.id"], filters: { status: "published", categories: { id: [c.id, ...children] } } as any, pagination: { take: 20 } })
          // not the photo of a product hidden from the website
          const shows = await websiteShows(req.scope)
          return (ps as any[]).find(shows)?.thumbnail ?? null
        }, null)
        return { id: c.id, name: c.name, handle: c.handle, description: c.description ?? null, image, children }
      }))
    }, []),
    safe(async () => (await query.graph({ entity: "product_tag", fields: ["id"], filters: { value: "winter" }, pagination: { take: 1 } })).data as any[], []),
    safe(async () => (await query.graph({ entity: "region", fields: ["id", "currency_code", "countries.iso_2"], pagination: { take: 20 } })).data as any[], []),
    safe(async () => { const d = await getDisplay(req.scope); return { discount_pill: d.discount_pill } }, { discount_pill: false }),
  ])
  const bd = regions.find((r) => r.countries?.some((c: any) => c.iso_2 === "bd")) ?? regions[0]
  res.json({ banners, categories, winter_tag_id: tags[0]?.id ?? null, region: bd ? { id: bd.id, currency_code: bd.currency_code } : null, display })
}
