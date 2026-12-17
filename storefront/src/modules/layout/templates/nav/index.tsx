import { Suspense } from "react"

import BrandLogo from "@modules/layout/components/theme/brand-logo"
import ThemeToggle from "@modules/layout/components/theme/theme-toggle"
import LangToggle from "@modules/layout/components/theme/lang-toggle"
import { getT } from "@lib/i18n/server"
import { listCategories } from "@lib/data/categories"
import { listEveryProduct, listProducts } from "@lib/data/products"
import { getPopularIds } from "@lib/data/kc"
import { brandsOf } from "@lib/util/brands"
import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { isShowable } from "@lib/util/showable"
import { shopSubcategories } from "@lib/util/subcategories"
import type { HttpTypes } from "@medusajs/types"
import { DeliveryVan } from "@modules/common/components/cartoons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import { BasketIcon } from "@modules/common/icons/kc-icons"
import AccountLink, { AccountLinkFallback } from "@modules/layout/components/account-link"
import CartButton from "@modules/layout/components/cart-button"
import NavLink from "@modules/layout/components/nav-link"
import MegaMenu, { MegaCategory, PILL_HERE, PillLink } from "@modules/layout/components/mega-menu"
import { getPills } from "@lib/data/promo-pills"
import { MobileSearch, SearchBox } from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"
import HideOnScroll from "@modules/layout/components/app-shell/hide-on-scroll"

const COUNTRY = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

/** what the dropdown's three product cards need, and what `isShowable` reads (a field list with a plain name is the whole list) */
const MENU_FIELDS =
  "id,handle,title,thumbnail,metadata,*categories,collection.id,collection.title,collection.handle,variants.id,variants.manage_inventory,variants.allow_backorder,variants.inventory_quantity,*variants.calculated_price"

async function getMenu(): Promise<MegaCategory[]> {
  const cats = await listCategories({ fields: "id,name,handle,description,rank,parent_category_id,*category_children" })
    .then((c) => c.filter((x) => !x.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
    .catch(() => [])

  const read = (queryParams: Record<string, unknown>) =>
    listProducts({ countryCode: COUNTRY, queryParams: { fields: MENU_FIELDS, ...queryParams } })
      .then(({ response }) => response)
      .catch(() => ({ products: [] as HttpTypes.StoreProduct[], count: 0 }))

  const rows = await Promise.all(
    cats.map(async (c) => {
      // the category and its subcategories, so a parent whose products are all filed under subcategories is not empty
      const ids = [c.id, ...(c.category_children ?? []).map((x) => x.id)]
      // 9 best sellers of the last 90 days, so three are left after the sold-out and hidden ones. The brands come from every product of
      // the category, read with the brand only (no prices or stock, which are what make a product read slow)
      const [listed, sellerIds, branded] = await Promise.all([
        read({ category_id: ids, limit: 12 }),
        getPopularIds(90, 9, ids),
        listEveryProduct({
          countryCode: COUNTRY,
          queryParams: { category_id: ids, fields: "id,collection_id,collection.id,collection.title,collection.handle" },
          max: 1000,
        }).catch(() => [] as HttpTypes.StoreProduct[]),
      ])
      return { c, ids, listed, sellerIds, branded }
    })
  )

  // one read for every category's best sellers
  const wanted = Array.from(new Set(rows.flatMap((r) => r.sellerIds)))
  const sold = new Map((wanted.length ? (await read({ id: wanted, limit: wanted.length })).products : []).map((p) => [p.id, p]))

  return rows.map(({ c, ids, listed, sellerIds, branded }) => {
    const { products, count } = listed
    const showable = (p: HttpTypes.StoreProduct) => isShowable(p, c.handle === "sexual-wellness")
    const top = sellerIds
      .map((id) => sold.get(id))
      .filter((p): p is HttpTypes.StoreProduct => !!p && showable(p) && !!p.categories?.some((x) => ids.includes(x.id)))
      .slice(0, 3)
    // a category that has not sold three yet is filled from its own list, and the column is then not called "Top selling"
    const picks = [...top, ...products.filter((p) => showable(p) && !top.some((t) => t.id === p.id))].slice(0, 3)

    return {
      name: c.name,
      handle: c.handle,
      description: c.description,
      count,
      topSelling: picks.length > 0 && picks.length === top.length,
      products: picks.map((p) => ({
        handle: p.handle,
        title: p.title,
        thumbnail: p.thumbnail,
        price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
      })),
      brands: brandsOf(branded),
      // the subcategories made in the admin (Categories page), in their order
      subs: shopSubcategories(c.category_children).slice(0, 12).map((x) => ({ name: x.name, handle: x.handle })),
    }
  })
}

export default async function Nav() {
  const tr = await getT()
  const [menu, pills] = await Promise.all([getMenu(), getPills(tr("Winter", "শীত"))])
  const home = tr("KeenCares home", "KeenCares হোম")

  return (
    <HideOnScroll>
      <header className="relative bg-blk-page max-small:border-b-2 max-small:border-blk-ink">
        {/* Logo | search | account + bag */}
        <nav className="content-wide grid grid-cols-[1fr_auto_1fr] small:grid-cols-[auto_minmax(0,1fr)_auto] items-center h-16 small:uh-[92] gap-x-4 medium:gap-x-7">
          <div className="flex items-center gap-4">
            <div className="small:hidden flex items-center gap-4">
              <SideMenu categories={menu.map((c) => ({ name: c.name, handle: c.handle }))} />
              <MobileSearch />
            </div>
            <LocalizedClientLink href="/" className="group hidden shrink-0 small:block" data-testid="nav-store-link" aria-label={home}>
              <BrandLogo className="uh-[60] w-auto max-w-none origin-left transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] motion-safe:group-hover:-rotate-3 motion-safe:group-hover:scale-105" />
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
              className={pillClass({ variant: "lime", size: "sm", className: "hidden small:inline-flex transition-transform hover:scale-105 motion-safe:hover:animate-kc-wiggle" })}
            >
              {tr("Bundles", "কম্বো অফার")}
            </LocalizedClientLink>
            <NavLink href="/blog">{tr("Blog", "ব্লগ")}</NavLink>
            <NavLink href="/track">{tr("Track order", "অর্ডার ট্র্যাক")}</NavLink>
            <LangToggle />
            <ThemeToggle />
            <Suspense fallback={<AccountLinkFallback label={tr("Login/sign up", "লগইন/সাইন আপ")} />}>
              <AccountLink />
            </Suspense>
            <Suspense
              fallback={
                // the same pill as the real Bag button (CartDropdown), with an empty count bubble: a bare icon here was 64 px narrower, so the
                // whole right-hand group jumped left when the bag arrived and a click aimed at the moon hit the language button (audit F-04)
                <LocalizedClientLink
                  href="/cart"
                  className="relative flex h-11 items-center gap-x-2.5 rounded-full bg-blk-ink pl-4 pr-3 text-[16px] font-semibold text-white small:h-12"
                  data-testid="nav-cart-link"
                >
                  <span aria-hidden><BasketIcon size={24} /></span>
                  <span className="sr-only">{tr("Bag", "ব্যাগ")}</span>{" "}
                  <span aria-hidden className="h-[26px] min-w-[26px] rounded-full bg-blk-lime px-1.5" />
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>

        {/* Desktop: centered colour categories with mega menu */}
        <div className="hidden small:block">
          <MegaMenu categories={menu} pills={pills} />
        </div>

        {/* Phones: swipeable colour chips */}
        {menu.length > 0 && (
          <div className="small:hidden border-t border-blk-ink/10">
            <ul className="content-wide flex items-center gap-2 h-12 overflow-x-auto no-scrollbar">
              {pills.map((p) => (
                <li key={p.href} className="shrink-0">
                  <PillLink pill={p} className={`block rounded-full border-2 border-blk-ink bg-blk-lime px-3.5 py-1 text-[14px] font-bold text-[#0E281A] ${PILL_HERE}`} />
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
