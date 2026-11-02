import { HttpTypes } from "@medusajs/types"
import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

/**
 * The seasonal shelf under the hero: moisturisers, lotions and hair care for the dry months. Its products are the ones tagged
 * `winter` in the admin, so the owner puts a product on it, or takes it off, from the product's own tags.
 */
export default async function WinterShelf({ products }: { products: HttpTypes.StoreProduct[] }) {
  const t = await getT()
  return (
    <section aria-label={t("Winter care", "শীতের যত্ন")} className="content-container py-6 small:py-10">
      <div className="relative overflow-hidden rounded-[28px] border-2 border-blk-ink bg-blk-green px-4 py-6 text-white shadow-[4px_4px_0_rgb(var(--kc-shadow))] small:px-8 small:py-9 kc-light">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-blk-lime small:h-72 small:w-72" />
        <div className="relative flex flex-col gap-2 small:flex-row small:items-end small:justify-between">
          <div className="min-w-0">
            <h2 className="kc-shout text-[40px] leading-none small:text-[clamp(44px,6vh,64px)]">{t("Winter care", "শীতের যত্ন")}</h2>
            <p className="mt-3 max-w-xl text-[16px] font-medium text-white/90 small:text-[18px]">
              {t("Moisturisers, lotions, creams and hair care for the dry season. Original products, cash on delivery.", "শুষ্ক মৌসুমের জন্য ময়েশ্চারাইজার, লোশন, ক্রিম ও হেয়ার কেয়ার। আসল পণ্য, ক্যাশ অন ডেলিভারি।")}
            </p>
          </div>
          <LocalizedClientLink href="/winter" className="inline-flex h-11 shrink-0 items-center self-start rounded-full border-2 border-blk-ink bg-blk-lime px-5 text-[16px] font-bold text-[#10201A] shadow-[3px_3px_0_#10201A] transition-transform active:translate-y-px small:self-auto">
            {t("See all winter care", "সব শীতের পণ্য দেখুন")}
          </LocalizedClientLink>
        </div>
        <ul className="relative mt-5 flex scroll-px-4 snap-x gap-3 overflow-x-auto rounded-[22px] bg-white p-3 pb-4 text-blk-ink no-scrollbar small:mt-7 small:grid small:grid-cols-4 small:gap-6 small:overflow-visible small:p-5 medium:grid-cols-5 small:max-medium:[&>li:nth-child(n+9)]:hidden">
          {products.map((p) => (
            <li key={p.id} className="flex w-[44%] shrink-0 snap-start xsmall:w-[38%] small:w-auto">
              <ProductPreview product={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
