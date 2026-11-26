import { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"

import { listCategories } from "@lib/data/categories"
import { getPills } from "@lib/data/promo-pills"
import { getT } from "@lib/i18n/server"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { themeFor } from "@lib/util/category-theme"
import { evenRowSpans } from "@lib/util/even-rows"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { LargeTitle, ListGroup, ListRow } from "@modules/mobile/list"

export const metadata: Metadata = {
  title: "Categories",
  alternates: { canonical: "/categories" },
  description:
    "Shop original supplements, healthcare, beauty, baby care and medical devices by category. Cash on delivery all over Bangladesh.",
}

type Tile = { id: string; name: string; handle: string; count: number; images: string[] }

export default async function CategoriesPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)
  if (!region) notFound()

  const categories = await listCategories({ fields: "id,name,handle,rank,parent_category_id" }).catch(() => [])
  const top = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))

  const tiles: Tile[] = await Promise.all(
    top.map(async (c) => {
      const r = await listProducts({
        regionId: region.id,
        queryParams: { category_id: [c.id], limit: 2, fields: "id,thumbnail" },
      })
        .then(({ response }) => response)
        .catch(() => ({ products: [], count: 0 }))
      return {
        id: c.id,
        name: c.name,
        handle: c.handle,
        count: r.count,
        images: r.products.map((p) => p.thumbnail).filter(Boolean) as string[],
      }
    })
  )
  const shown = tiles.filter((t) => t.count > 0)
  const list = shown.length ? shown : tiles
  const spans = evenRowSpans(list.length)
  const tr = await getT()
  // the computer header shows the promo pills (Winter, menu pills) ahead of the categories; a phone has no such header, so they lead this list
  const pills = await getPills(tr("Winter", "শীত"))
  const links = [
    { href: "/store", label: tr("All products", "সব পণ্য") },
    { href: "/bundles", label: tr("Bundles & offers", "কম্বো অফার") },
    { href: "/track", label: tr("Track order", "অর্ডার ট্র্যাক করুন") },
  ]

  return (
    <div className="bg-blk-paper pb-8 small:bg-transparent small:pb-24">
      <LargeTitle title={tr("Categories", "ক্যাটাগরি")} sub={tr(`${list.length} departments, all original`, `${list.length}টি বিভাগ, সব অরিজিনাল`)} />

      {/* Desktop heading */}
      <div className="content-container hidden pt-14 small:block">
        {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
        <p role="heading" aria-level={1} className="kc-shout text-[96px] text-blk-ink">{tr("Categories", "ক্যাটাগরি")}</p>
        <p className="mt-2 text-[16px] text-blk-ink/70">{tr("Shop original healthcare, supplements, beauty and baby care by department.", "অরিজিনাল হেলথকেয়ার, সাপ্লিমেন্ট, বিউটি ও বেবি কেয়ার পণ্য, বিভাগ ধরে বেছে নিন।")}</p>
      </div>

      <div className="content-container pt-1 small:pt-10">
        <ul className="grid grid-cols-2 gap-3 small:grid-cols-12 small:gap-6" data-testid="category-tiles">
          {list.map((t, i) => (
            <li key={t.id} className={`min-w-0 ${spans[i]} ${i === list.length - 1 && list.length % 2 === 1 ? "col-span-2" : ""}`}>
              <CategoryTile tile={t} />
            </li>
          ))}
        </ul>

        <ListGroup className="mt-7 small:hidden" title={tr("Shop", "কেনাকাটা")}>
          {pills.map((p) => (
            <ListRow key={p.href} href={p.href} title={p.label} icon="sparkle" tint="bg-blk-lime text-blk-ink" external={/^https?:\/\//i.test(p.href)} />
          ))}
          <ListRow href="/store" title={links[0].label} icon="grid" tint="bg-blk-green text-white" />
          <ListRow href="/bundles" title={links[1].label} subtitle={tr("Save more when you buy together", "একসাথে কিনলে বেশি সাশ্রয়")} icon="gift" tint="bg-blk-lime text-blk-ink" />
          <ListRow href="/track" title={links[2].label} icon="truck" tint="bg-blk-green text-white" />
        </ListGroup>

        {/* Desktop: the same shortcuts as plain links */}
        <div className="mt-12 hidden flex-wrap gap-3 small:flex">
          {links.map((l) => (
            <LocalizedClientLink
              key={l.href}
              href={l.href}
              className="rounded-full border-2 border-blk-ink bg-white px-5 py-2.5 text-[16px] font-bold transition-colors hover:bg-blk-lime"
            >
              {l.label}
            </LocalizedClientLink>
          ))}
        </div>
      </div>
    </div>
  )
}

async function CategoryTile({ tile }: { tile: Tile }) {
  const t = await getT()
  const theme = themeFor(tile.handle)
  const imgs = tile.images.slice(0, 2)
  return (
    <LocalizedClientLink
      href={`/categories/${tile.handle}`}
      className="kc-light kc-dim relative flex h-[168px] flex-col overflow-hidden rounded-[18px] p-3.5 transition-transform active:scale-[0.98] small:h-[230px] small:rounded-[28px] small:border-2 small:border-blk-ink small:p-6 small:hover:-translate-y-1"
      style={{ background: theme.bg, color: theme.fg }}
    >
      <span className="line-clamp-2 text-[16px] font-extrabold leading-[1.15] tracking-[-0.01em] small:kc-shout small:text-[40px] small:leading-[0.95] small:tracking-normal">{tile.name}</span>
      <span className="mt-0.5 text-[14px] font-semibold small:text-[16px]">
        {t(`${tile.count} ${tile.count === 1 ? "product" : "products"}`, `${tile.count}টি পণ্য`)}
      </span>
      <span className="pointer-events-none absolute bottom-3 right-3 flex items-end small:bottom-5 small:right-5" aria-hidden>
        {imgs.map((src, i) => (
          <span
            key={src + i}
            className={`relative block overflow-hidden rounded-full bg-white ${
              i === 0 ? "z-10 h-[72px] w-[72px] small:h-[104px] small:w-[104px]" : "-ml-4 mb-6 h-[52px] w-[52px] small:-ml-6 small:mb-10 small:h-[76px] small:w-[76px]"
            }`}
          >
            <Image src={src} alt="" fill sizes="104px" className="object-contain p-[16%] mix-blend-multiply" />
          </span>
        ))}
      </span>
    </LocalizedClientLink>
  )
}
