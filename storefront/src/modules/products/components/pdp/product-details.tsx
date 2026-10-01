import { HttpTypes } from "@medusajs/types"

/** Description + a facts table (compliance info) + how-to-use / ingredients / warnings. */
export default function ProductDetails({ product }: { product: HttpTypes.StoreProduct }) {
  const m = (product.metadata || {}) as Record<string, any>
  const expiry = m.kc_expiry ? new Date(`${m.kc_expiry}-01`) : null
  const facts: [string, string | null | undefined][] = [
    ["Brand", product.collection?.title],
    ["Country of origin", m.kc_origin],
    ["Importer", m.kc_importer],
    ["Net quantity", m.kc_net_qty],
    ["Batch no.", m.kc_batch],
    ["Expiry", expiry && !isNaN(+expiry) ? expiry.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : m.kc_expiry],
    ["MRP", m.kc_mrp ? `৳${Number(m.kc_mrp).toLocaleString("en-IN")}` : null],
    ["Product code", product.variants?.[0]?.sku],
  ]
  const blocks = [
    { title: "How to use", body: m.kc_how_to_use, bg: "bg-blk-lime" },
    { title: "Ingredients", body: m.kc_ingredients, bg: "bg-blk-sky" },
    { title: "Warnings", body: m.kc_warnings, bg: "bg-blk-rose" },
  ].filter((b) => b.body)
  const shown = facts.filter(([, v]) => v)

  return (
    <div className="grid gap-8 medium:grid-cols-[1.3fr_1fr]">
      <div>
        <h3 className="kc-shout text-[34px] small:text-[44px]">About this product</h3>
        <div className="mt-4 whitespace-pre-line text-[17px] leading-relaxed text-blk-ink/85" data-testid="product-description">
          {product.description || "Details coming soon."}
        </div>
        {blocks.length > 0 && (
          <div className="mt-8 grid gap-3">
            {blocks.map((b, i) => (
              <details key={b.title} open={i === 0} className={`group rounded-3xl border-2 border-blk-ink ${b.bg} [&_summary::-webkit-details-marker]:hidden`}>
                <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-[17px] font-black">
                  {b.title}
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[18px] transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <div className="whitespace-pre-line px-5 pb-5 text-[16px] leading-relaxed">{b.body}</div>
              </details>
            ))}
          </div>
        )}
      </div>

      {shown.length > 0 && (
        <div className="self-start rounded-3xl border-2 border-blk-ink bg-white">
          <p className="border-b-2 border-blk-ink px-5 py-4 text-[17px] font-black">Product facts</p>
          <dl className="divide-y-2 divide-dashed divide-blk-ink/10">
            {shown.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-5 py-3 text-[15px]">
                <dt className="text-blk-ink/60">{k}</dt>
                <dd className="text-right font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t-2 border-blk-ink bg-blk-paper px-5 py-3 text-[13px] text-blk-ink/70 rounded-b-[22px]">
            Always read the label. Supplements are not a substitute for a varied diet or medical advice.
          </p>
        </div>
      )}
    </div>
  )
}
