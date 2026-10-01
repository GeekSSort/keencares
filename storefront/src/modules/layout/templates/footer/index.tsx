import { listCategories } from "@lib/data/categories"
import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default async function Footer() {
  const categories = await listCategories({ fields: "id,name,handle,rank,parent_category_id" })
    .then((cats) => cats.filter((c) => !c.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
    .catch(() => [])

  return (
    <footer className="overflow-hidden border-t-2 border-blk-ink bg-blk-green text-white">
      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-10 pt-16 small:pt-20">
        <div className="small:col-span-5">
          <p className="kc-shout kc-bn text-[52px] small:text-[64px]">সঠিক পণ্য, সঠিক যত্ন</p>
          <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-white/85">
            Original supplements, health care and beauty, delivered across Bangladesh with cash on delivery.
          </p>
        </div>

        <div className="small:col-span-4">
          <p className="mb-4 text-[14px] font-bold uppercase tracking-wide text-blk-lime">Shop</p>
          <ul className="flex flex-wrap gap-2" data-testid="footer-categories">
            {categories.map((c) => {
              const t = themeFor(c.handle)
              return (
                <li key={c.id}>
                  <LocalizedClientLink
                    href={`/categories/${c.handle}`}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3.5 text-[14px] font-semibold transition-colors hover:bg-white hover:text-blk-ink"
                    data-testid="category-link"
                  >
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: t.bg === "#009245" ? "#D4F53C" : t.bg }} />
                    {c.name}
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="small:col-span-3">
          <p className="mb-4 text-[14px] font-bold uppercase tracking-wide text-blk-lime">Help</p>
          <ul className="flex flex-col gap-2 text-[15px] font-medium">
            <li><LocalizedClientLink href="/bundles" className="hover:text-blk-lime">Bundles</LocalizedClientLink></li>
            <li><LocalizedClientLink href="/track" className="hover:text-blk-lime">Track your order</LocalizedClientLink></li>
            <li><LocalizedClientLink href="/blog" className="hover:text-blk-lime">Blog</LocalizedClientLink></li>
            <li><LocalizedClientLink href="/account" className="hover:text-blk-lime">My account and orders</LocalizedClientLink></li>
            <li><LocalizedClientLink href="/cart" className="hover:text-blk-lime">Bag</LocalizedClientLink></li>
            <li>Inside Dhaka delivery ৳70</li>
            <li>Outside Dhaka delivery ৳130</li>
          </ul>
        </div>
      </div>

      {/* Giant wordmark */}
      <p aria-hidden className="kc-shout mt-12 select-none whitespace-nowrap text-center text-[22vw] leading-[0.78] text-blk-lime">
        keencares
      </p>
      <div className="bg-blk-ink">
        <div className="content-container flex flex-col small:flex-row justify-between gap-2 py-5 text-[13px] text-white/70">
          <span>© {new Date().getFullYear()} KeenCares. All rights reserved.</span>
          <span>Cash on delivery all over Bangladesh</span>
        </div>
      </div>
    </footer>
  )
}
