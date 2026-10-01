import { listBundles } from "@lib/data/bundles"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import BundleCard from "./bundle-card"

/** "Bundle & save" block on a product page: every live bundle that includes this product. */
export default async function BundleOffers({ productId, countryCode }: { productId: string; countryCode: string }) {
  const bundles = await listBundles(countryCode, { product_id: productId })
  if (!bundles.length) return null
  return (
    <section aria-labelledby="bundles-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[14px] font-black uppercase tracking-[0.14em] text-blk-green">Pay less together</p>
          <h2 id="bundles-title" className="kc-shout text-[40px] small:text-[56px] leading-none">Bundle &amp; save</h2>
        </div>
        <LocalizedClientLink href="/bundles" className="text-[15px] font-bold underline underline-offset-4 hover:text-blk-green">All bundles →</LocalizedClientLink>
      </div>
      <div className={`grid gap-6 ${bundles.length > 1 ? "medium:grid-cols-2" : ""}`}>
        {bundles.slice(0, 4).map((b) => <BundleCard key={b.id} bundle={b} />)}
      </div>
    </section>
  )
}
