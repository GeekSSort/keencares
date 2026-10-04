import { listBundles } from "@lib/data/bundles"
import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BundleCard from "./bundle-card"

/** "Bundle & save" block on a product page: every live bundle that includes this product. */
export default async function BundleOffers({ productId, countryCode }: { productId: string; countryCode: string }) {
  const bundles = await listBundles(countryCode, { product_id: productId })
  if (!bundles.length) return null
  const t = await getT()
  return (
    <section aria-labelledby="bundles-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h2 id="bundles-title" className="kc-shout text-[24px] small:text-[56px] leading-none">{t("Bundle & save", "কম্বোতে সাশ্রয়")}</h2>
        <LocalizedClientLink href="/bundles" className="text-[16px] font-bold underline underline-offset-4 hover:text-blk-leaf">{t("All bundles →", "সব কম্বো অফার →")}</LocalizedClientLink>
      </div>
      <div className={`grid gap-6 ${bundles.length > 1 ? "medium:grid-cols-2" : ""}`}>
        {bundles.slice(0, 4).map((b) => <BundleCard key={b.id} bundle={b} />)}
      </div>
    </section>
  )
}
