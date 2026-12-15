import { getBanners, getOffers } from "@lib/data/kc"
import { listProducts } from "@lib/data/products"
import { getTagIds } from "@lib/data/tags"

export type NavPill = { label: string; href: string }

const COUNTRY = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

/** Promo pills ahead of the categories: Winter (when at least 3 products carry the `winter` tag), then up to 3 of the owner's: live offer pages marked "in the menu" (Admin > Offer pages) first, then menu pills set in Admin > Banners. Never throws. Shared by the computer header and the phone home and Categories screens (the header itself is not drawn on a phone). */
export async function getPills(winterLabel: string): Promise<NavPill[]> {
  try {
    const [banners, offers, tags] = await Promise.all([getBanners(), getOffers(), getTagIds(["winter"])])
    const winter = tags.winter
      ? await listProducts({ countryCode: COUNTRY, queryParams: { tag_id: [tags.winter], limit: 3 } })
          .then(({ response }) => response.products.length >= 3)
          .catch(() => false)
      : false
    const set = [
      ...offers.filter((o) => o.in_menu).map((o) => ({ label: o.title, href: `/offers/${o.handle}` })),
      ...banners.filter((b) => b.placement === "pill" && b.title && b.link).map((b) => ({ label: b.title, href: b.link as string })),
    ].slice(0, 3)
    const pills = [...(winter ? [{ label: winterLabel, href: "/winter" }] : []), ...set]
    return pills.filter((p, i) => pills.findIndex((q) => q.href === p.href) === i)
  } catch {
    return []
  }
}

