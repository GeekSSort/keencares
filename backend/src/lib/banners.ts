import { MedusaContainer } from "@medusajs/framework/types"
import { kc } from "./kc-service"

/** Live means switched on and inside its dates (an empty start or end is open). */
export const isLive = (b: { starts_at?: Date | string | null; ends_at?: Date | string | null }, now = Date.now()) =>
  (!b.starts_at || new Date(b.starts_at).getTime() <= now) && (!b.ends_at || new Date(b.ends_at).getTime() >= now)

/** The banners that are live right now, in display order, as the shop API shows them (GET /store/banners and /store/kc/app-home). */
export async function liveBanners(container: MedusaContainer) {
  const rows = await kc(container).listBanners({ active: true }, { order: { rank: "ASC", created_at: "DESC" }, take: 100 })
  return rows
    .filter((b: any) => isLive(b))
    .map((b: any) => ({ id: b.id, title: b.title, image: b.image, image_mobile: b.image_mobile, link: b.link, placement: b.placement, button_label: b.button_label ?? null }))
}
