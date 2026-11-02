import { Suspense } from "react"

import BrandLogo from "@modules/layout/components/theme/brand-logo"
import ThemeToggle from "@modules/layout/components/theme/theme-toggle"
import LangToggle from "@modules/layout/components/theme/lang-toggle"
import { getT } from "@lib/i18n/server"
import { listCategories } from "@lib/data/categories"
import { listProducts } from "@lib/data/products"
import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { DeliveryVan } from "@modules/common/components/cartoons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BagIcon, UserIcon } from "@modules/common/icons/kc-icons"
import CartButton from "@modules/layout/components/cart-button"
import MegaMenu, { MegaCategory, NavPill, PillLink } from "@modules/layout/components/mega-menu"
import { getBanners } from "@lib/data/kc"
import { getTagIds } from "@lib/data/tags"
import { MobileSearch, SearchBox } from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"
import HideOnScroll from "@modules/layout/components/app-shell/hide-on-scroll"

const COUNTRY = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

async function getMenu(): Promise<MegaCategory[]> {
  const cats = await listCategories({ fields: "id,name,handle,description,rank,parent_category_id" })
    .then((c) => c.filter((x) => !x.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
    .catch(() => [])

  return Promise.all(
    cats.map(async (c) => {
      const { products, count } = await listProducts({
        countryCode: COUNTRY,
        queryParams: {
          category_id: [c.id],
          limit: 12,
          fields: "id,handle,title,thumbnail,*collection,*variants.calculated_price",
        },
      })
        .then(({ response }) => response)
        .catch(() => ({ products: [], count: 0 }))

      const brands = new Map<string, string>()
      products.forEach((p) => p.collection && brands.set(p.collection.handle, p.collection.title))

      return {
        name: c.name,
        handle: c.handle,
        description: c.description,
        count,
        products: products.slice(0, 4).map((p) => ({
          handle: p.handle,
          title: p.title,
          thumbnail: p.thumbnail,
          price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
        })),
        brands: Array.from(brands.entries()).slice(0, 8).map(([handle, title]) => ({ handle, title })),
      }
    })
  )
}

/** Promo pills ahead of the categories: Winter (when at least 3 products carry the `winter` tag), then up to 3 set in Admin > Banners. Never throws. */
async function getPills(winterLabel: string): Promise<NavPill[]> {
  try {
    const [banners, tags] = await Promise.all([getBanners(), getTagIds(["winter"])])
    const winter = tags.winter
      ? await listProducts({ countryCode: COUNTRY, queryParams: { tag_id: [tags.winter], limit: 3 } })
          .then(({ response }) => response.products.length >= 3)
          .catch(() => false)
      : false
    const set = banners.filter((b) => b.placement === "pill" && b.title && b.link).slice(0, 3).map((b) => ({ label: b.title, href: b.link as string }))
    const pills = [...(winter ? [{ label: winterLabel, href: "/winter" }] : []), ...set]
    return pills.filter((p, i) => pills.findIndex((q) => q.href === p.href) === i)
  } catch {
    return []
  }
}

export default async function Nav() {
  const tr = await getT()
  const [menu, pills] = await Promise.all([getMenu(), getPills(tr("Winter", "শীত"))])
  const home = tr("KeenCares home", "KeenCares হোম")

  return (
    <HideOnScroll>
      <header className="relative bg-white border-b-2 border-blk-ink">
        {/* Logo | search | account + bag */}
        <nav className="content-container grid grid-cols-[1fr_auto_1fr] small:grid-cols-[auto_minmax(0,1fr)_auto] medium:grid-cols-[1fr_minmax(0,560px)_1fr] items-center h-16 small:h-[84px] gap-x-4 medium:gap-x-6">
          <div className="flex items-center gap-4">
            <div className="small:hidden flex items-center gap-4">
              <SideMenu categories={menu.map((c) => ({ name: c.name, handle: c.handle }))} />
              <MobileSearch />
            </div>
            <LocalizedClientLink href="/" className="group hidden shrink-0 small:block" data-testid="nav-store-link" aria-label={home}>
              <BrandLogo className="h-12 w-auto max-w-none origin-left transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105" />
            </LocalizedClientLink>
          </div>

          {/* phones: logo in the middle; desktop: big search */}
          <LocalizedClientLink href="/" className="small:hidden justify-self-center" aria-label={home}>
            <BrandLogo className="h-9 w-auto" />
          </LocalizedClientLink>
          <div className="hidden small:block w-full">
            <SearchBox />
          </div>

          <div className="flex items-center justify-end gap-x-3 whitespace-nowrap text-blk-ink medium:gap-x-5">
            <LocalizedClientLink
              href="/bundles"
              className="hidden small:inline-flex -rotate-2 items-center rounded-full bg-blk-lime px-3 py-1 text-[14px] font-black transition-transform hover:rotate-2 hover:scale-105 motion-safe:hover:animate-kc-wiggle"
            >
              {tr("Bundles", "কম্বো অফার")}
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/blog"
              className="hidden small:inline-flex items-center py-2 text-[16px] font-semibold hover:text-blk-leaf relative after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-blk-green after:transition-transform after:duration-300 hover:after:scale-x-100"
            >
              {tr("Blog", "ব্লগ")}
            </LocalizedClientLink>
            <LangToggle />
            <ThemeToggle />
            <LocalizedClientLink
              className="group hidden small:flex items-center gap-x-2 py-2 text-[16px] font-semibold hover:text-blk-leaf relative after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-blk-green after:transition-transform after:duration-300 hover:after:scale-x-100"
              href="/account"
              data-testid="nav-account-link"
            >
              <span className="transition-transform duration-300 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:scale-110"><UserIcon /></span>
              <span>{tr("Account", "অ্যাকাউন্ট")}</span>
            </LocalizedClientLink>
            <Suspense
              fallback={
                <LocalizedClientLink href="/cart" className="flex items-center gap-x-2" data-testid="nav-cart-link">
                  <BagIcon />
                  <span className="sr-only">{tr("Bag", "ব্যাগ")}</span>
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>

        {/* Desktop: centered colour categories with mega menu */}
        <div className="hidden small:block border-t border-blk-ink/10">
          <MegaMenu categories={menu} pills={pills} />
        </div>

        {/* Phones: swipeable colour chips */}
        {menu.length > 0 && (
          <div className="small:hidden border-t border-blk-ink/10">
            <ul className="content-container flex items-center gap-2 h-12 overflow-x-auto no-scrollbar">
              {pills.map((p) => (
                <li key={p.href} className="shrink-0">
                  <PillLink pill={p} className="block rounded-full border-2 border-blk-ink bg-blk-lime px-3.5 py-1 text-[14px] font-bold text-[#10201A]" />
                </li>
              ))}
              {menu.map((c) => {
                const t = themeFor(c.handle)
                return (
                  <li key={c.handle} className="shrink-0">
                    <LocalizedClientLink
                      href={`/categories/${c.handle}`}
                      className="block rounded-full px-3.5 py-1.5 text-[14px] font-semibold"
                      style={{ background: t.bg, color: t.fg }}
                    >
                      {c.name}
                    </LocalizedClientLink>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {/* desktop: a little van drives along the bottom border every so often */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[18px] overflow-hidden small:block">
          <DeliveryVan road={false} className="kc-nav-van h-[18px] w-auto" />
        </div>
      </header>
    </HideOnScroll>
  )
}
