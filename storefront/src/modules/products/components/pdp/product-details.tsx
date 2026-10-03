import { HttpTypes } from "@medusajs/types"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import React from "react"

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
    { title: "Ingredients", body: m.kc_ingredients, bg: "bg-blk-paper" },
    { title: "Warnings", body: m.kc_warnings, bg: "kc-light bg-amber-100" },
  ].filter((b) => b.body)
  const shown = facts.filter(([, v]) => v)
  const highlights = String(m.kc_highlights || "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)

  const rows: { title: string; icon: IconName; tint: string; body: React.ReactNode }[] = [
    {
      title: "Description",
      icon: "file",
      tint: "bg-blk-green text-white",
      body: <div className="whitespace-pre-line" data-testid="product-description-mobile">{product.description || "Details coming soon."}</div>,
    },
    ...(highlights.length
      ? [
          {
            title: "Highlights",
            icon: "sparkle" as IconName,
            tint: "bg-blk-lime text-blk-ink",
            body: (
              <ul className="grid gap-2">
                {highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Icon name="check" size={18} className="mt-0.5 shrink-0 text-blk-leaf" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
    ...blocks.map((b) => ({
      title: b.title,
      icon: (b.title === "How to use" ? "info" : b.title === "Ingredients" ? "pill" : "alert") as IconName,
      tint: b.title === "How to use" ? "bg-blk-green text-white" : b.title === "Ingredients" ? "bg-blk-ink text-white" : "bg-blk-lime text-blk-ink",
      body: <div className="whitespace-pre-line">{b.body}</div>,
    })),
    ...(shown.length
      ? [
          {
            title: "Product facts",
            icon: "receipt" as IconName,
            tint: "bg-blk-green text-white",
            body: (
              <>
                <dl className="divide-y divide-blk-ink/10">
                  {shown.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-2">
                      <dt className="text-blk-ink/70">{k}</dt>
                      <dd className="min-w-0 break-words text-right font-semibold text-blk-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-[14px] text-blk-ink/70">Always read the label. Supplements are not a substitute for a varied diet or medical advice.</p>
              </>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      {/* phones: inset grouped list of expandable rows */}
      <div className="small:hidden">
        <SectionHead title="About this product" />
        <div className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
          {rows.map((row, i) => (
            <details key={row.title} open={i === 0} className="group/row [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-2.5 transition-colors active:bg-blk-ink/5">
                <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] ${row.tint}`}>
                  <Icon name={row.icon} size={18} />
                </span>
                <span className="min-w-0 flex-1 text-[16px]">{row.title}</span>
                <Icon name="down" size={18} className="shrink-0 text-blk-ink/70 transition-transform duration-300 group-open/row:rotate-180" />
              </summary>
              <div className="px-4 pb-4 text-[16px] leading-relaxed text-blk-ink/80 motion-safe:animate-[kc-fade-up_.3s_ease-out_both]">{row.body}</div>
            </details>
          ))}
        </div>
      </div>
    <div className="hidden gap-8 small:grid medium:grid-cols-[1.3fr_1fr]">
      <div>
        <h3 className="kc-shout text-[36px] small:text-[44px]">About this product</h3>
        <div className="mt-4 whitespace-pre-line text-[16px] leading-relaxed text-blk-ink/85" data-testid="product-description">
          {product.description || "Details coming soon."}
        </div>
        {blocks.length > 0 && (
          <div className="mt-8 grid gap-3">
            {blocks.map((b, i) => (
              <details key={b.title} open={i === 0} className={`group rounded-3xl border-2 border-blk-ink ${b.bg} [&_summary::-webkit-details-marker]:hidden`}>
                <summary className="flex cursor-pointer items-center justify-between px-5 py-4 text-[16px] font-black">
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
          <p className="border-b-2 border-blk-ink px-5 py-4 text-[16px] font-black">Product facts</p>
          <dl className="divide-y-2 divide-dashed divide-blk-ink/10">
            {shown.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-5 py-3 text-[16px]">
                <dt className="text-blk-ink/70">{k}</dt>
                <dd className="text-right font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t-2 border-blk-ink bg-blk-paper px-5 py-3 text-[14px] text-blk-ink/70 rounded-b-[22px]">
            Always read the label. Supplements are not a substitute for a varied diet or medical advice.
          </p>
        </div>
      )}
    </div>
    </>
  )
}
