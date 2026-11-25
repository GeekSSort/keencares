import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Mascot } from "@modules/common/components/cartoons"
import Suggestions from "@modules/common/components/suggestions"

// One empty state for phones and desktop (same shapes and colours, scaled down on phones).
const EmptyCartMessage = async () => {
  const t = await getT()
  return (
  <div className="flex flex-col items-center px-4 pb-10 pt-12 text-center motion-safe:animate-kc-fade-up small:py-16" data-testid="empty-cart-message">
    <Mascot mood="confused" className="h-40 w-auto small:h-52" />
    <h2 className="kc-shout mt-4 text-[44px] small:mt-5 small:text-[64px]">{t("Nothing here yet", "এখনো কিছু নেই")}</h2>
    <p className="mt-2 max-w-md text-[16px] text-blk-ink/70 small:text-[16px]">{t("Your bag is empty. Find original supplements, skincare and baby care - delivered with cash on delivery.", "আপনার ব্যাগ খালি। অরিজিনাল সাপ্লিমেন্ট, স্কিনকেয়ার ও বেবি কেয়ার দেখুন - ক্যাশ অন ডেলিভারিতে পৌঁছে যাবে।")}</p>
    <div className="mt-7 flex w-full max-w-[360px] flex-col gap-3 small:mt-8 small:max-w-none small:flex-row small:justify-center">
      <LocalizedClientLink href="/store" className="inline-flex h-[52px] items-center justify-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5 small:h-12">{t("Shop all products", "সব পণ্য দেখুন")}</LocalizedClientLink>
      <LocalizedClientLink href="/bundles" className="inline-flex h-[52px] items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0.5 small:h-12">{t("See bundle offers", "কম্বো অফার দেখুন")}</LocalizedClientLink>
    </div>
    <div className="mt-12 w-full small:mt-16">
      <Suggestions title={t("Popular right now", "এখন যা সবাই কিনছেন")} />
    </div>
  </div>
  )
}

export default EmptyCartMessage
