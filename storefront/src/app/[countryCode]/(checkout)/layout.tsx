import { getT } from "@lib/i18n/server"
import { getShopDetails } from "@lib/data/kc"
import FreeDeliveryScope from "@modules/common/components/free-delivery/scope"
import ShopDetailsScope from "@modules/common/components/shop-details/scope"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BrandLogo from "@modules/layout/components/theme/brand-logo"
import { Icon } from "@modules/common/icons/kc-icons"

export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const t = await getT()
  const shop = await getShopDetails()
  const STEPS = [t("Bag", "ব্যাগ"), t("Details & payment", "ঠিকানা ও পেমেন্ট"), t("Done", "সম্পন্ন")]
  return (
    <div className="relative min-h-dvh w-full bg-blk-paper">
      {/* phones: iOS navigation bar (the (main) top bar / tab bar don't exist here) */}
      <header className="sticky top-0 z-40 border-b border-blk-ink/10 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 small:hidden">
        <nav className="grid h-[52px] grid-cols-[1fr_auto_1fr] items-center px-2">
          <LocalizedClientLink href="/cart" aria-label={t("Back to bag", "ব্যাগে ফিরে যান")} className="flex h-11 items-center gap-0.5 justify-self-start rounded-lg pr-2 text-[16px] text-blk-leaf active:opacity-60">
            <Icon name="back" size={26} className="shrink-0" />
            {t("Bag", "ব্যাগ")}
          </LocalizedClientLink>
          <div className="text-center leading-tight">
            <p className="text-[16px] font-semibold">{t("Checkout", "চেকআউট")}</p>
            <p className="flex items-center justify-center gap-1 text-[12px] text-blk-ink/70"><Icon name="lock" size={12} className="shrink-0" />{t("100% original · Cash on delivery", "100% অরিজিনাল · ক্যাশ অন ডেলিভারি")}</p>
          </div>
          <a href={`tel:${shop.phone}`} className="flex h-11 w-11 items-center justify-center justify-self-end rounded-full text-blk-ink active:bg-blk-ink/10" aria-label={t("Call the shop for help", "সাহায্যের জন্য দোকানে ফোন করুন")}>
            <Icon name="phone" size={22} />
          </a>
        </nav>
      </header>
      <header className="hidden border-b-2 border-blk-ink bg-white small:block">
        <nav className="content-container flex h-16 items-center justify-between gap-4 small:h-20">
          <LocalizedClientLink href="/cart" className="flex flex-1 basis-0 items-center gap-2 text-[14px] font-bold hover:text-blk-leaf" data-testid="back-to-cart-link">
            <span aria-hidden>←</span>
            <span className="hidden small:inline">{t("Back to bag", "ব্যাগে ফিরে যান")}</span>
            <span className="small:hidden">{t("Bag", "ব্যাগ")}</span>
          </LocalizedClientLink>
          <LocalizedClientLink href="/" data-testid="store-link" aria-label={t("KeenCares home", "KeenCares হোম")}>
            <BrandLogo className="h-9 w-auto small:h-11" />
          </LocalizedClientLink>
          <div className="flex flex-1 basis-0 items-center justify-end gap-1.5 text-[14px] font-bold text-blk-ink/70">
            <Icon name="lock" size={16} className="shrink-0" /><span className="hidden small:inline">{t("Secure checkout", "নিরাপদ চেকআউট")}</span>
          </div>
        </nav>
        <ol className="content-container hidden items-center gap-2 pb-4 small:flex" aria-label={t("Checkout progress", "চেকআউটের ধাপ")}>
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2 text-[14px] font-bold">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-blk-ink text-[12px] ${i === 0 ? "bg-blk-green text-white" : i === 1 ? "bg-blk-lime" : "bg-white"}`}>{i === 0 ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className={i === 1 ? "" : "text-blk-ink/70"}>{s}</span>
              {i < STEPS.length - 1 && <span className="mx-2 h-0.5 w-10 bg-blk-ink/20" aria-hidden />}
            </li>
          ))}
        </ol>
      </header>
      <div className="relative" data-testid="checkout-container"><ShopDetailsScope><FreeDeliveryScope>{children}</FreeDeliveryScope></ShopDetailsScope></div>
      <footer className="hidden border-t-2 border-blk-ink/10 py-6 small:block text-center text-[14px] text-blk-ink/70">
        {t("Cash on delivery all over Bangladesh - bKash - Cards - 100% original products", "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি - বিকাশ - কার্ড - 100% অরিজিনাল পণ্য")}
      </footer>
    </div>
  )
}
