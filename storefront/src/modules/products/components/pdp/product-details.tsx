import { HttpTypes } from "@medusajs/types"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import { DescBlock, parseDescription, splitDescription } from "@lib/util/description"
import React from "react"
import { getLang, getT } from "@lib/i18n/server"
import { benefitLines, benefitParts, ingredientParts } from "@lib/util/benefit"

const DescBlocks = ({ blocks }: { blocks: DescBlock[] }) => (
  <>
    {blocks.map((b, i) =>
      b.type === "h" ? (
        <h4 key={i} className="mt-5 text-[16px] font-black text-blk-ink first:mt-0">{b.text}</h4>
      ) : b.type === "ul" ? (
        <ul key={i} className="mt-2 grid list-disc gap-1.5 pl-5 marker:text-blk-leaf">
          {b.items.map((x, j) => <li key={j}>{x}</li>)}
        </ul>
      ) : (
        <p key={i} className="mt-2 first:mt-0">{b.text}</p>
      )
    )}
  </>
)

/** A section's text: one line is a sentence, several lines are a list; a blank line starts a new group (a second language, say). */
function Lines({ text }: { text: string }) {
  const groups = String(text).split(/\n\s*\n/).map((g) => g.split("\n").map((l) => l.trim()).filter(Boolean)).filter((g) => g.length)
  return (
    <div className="grid gap-3">
      {groups.map((g, i) =>
        g.length === 1 ? (
          <p key={i}>{g[0]}</p>
        ) : (
          <ul key={i} className="grid list-disc gap-1.5 pl-5 marker:text-blk-leaf">
            {g.map((l, j) => <li key={j}>{l}</li>)}
          </ul>
        )
      )}
    </div>
  )
}

/** The description as headings, lists and paragraphs; anything past the opening sits behind "Read more". */
async function Description({ text, testId }: { text?: string | null; testId: string }) {
  const t = await getT()
  const [lead, rest] = splitDescription(parseDescription(text || ""))
  if (!lead.length) return <p data-testid={testId}>{t("Details coming soon.", "বিস্তারিত শীঘ্রই আসছে।")}</p>
  return (
    <div className="max-w-[65ch]" data-testid={testId}>
      <DescBlocks blocks={lead} />
      {rest.length > 0 && (
        <details className="group/more mt-3 [&_summary::-webkit-details-marker]:hidden">
          <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1 font-bold text-blk-leaf underline underline-offset-4 group-open/more:sr-only">
            {t("Read more", "আরও পড়ুন")}
          </summary>
          <DescBlocks blocks={rest} />
        </details>
      )}
    </div>
  )
}

/** Description + a facts table (compliance info) + how-to-use / ingredients / warnings. */
export default async function ProductDetails({ product }: { product: HttpTypes.StoreProduct }) {
  const t = await getT()
  const loc = (await getLang()) === "bn" ? "bn-BD-u-nu-latn" : "en-GB"
  const CODE = t("Product code", "পণ্য কোড")
  const m = (product.metadata || {}) as Record<string, any>
  const expiry = m.kc_expiry ? new Date(`${m.kc_expiry}-01`) : null
  const facts: [string, string | null | undefined][] = [
    [t("Brand", "ব্র্যান্ড"), product.collection?.title],
    [t("Country of origin", "প্রস্তুতকারী দেশ"), m.kc_origin],
    [t("Importer", "আমদানিকারক"), m.kc_importer],
    [t("Net quantity", "নিট পরিমাণ"), m.kc_net_qty],
    [t("Batch no.", "ব্যাচ নং"), m.kc_batch],
    [t("Expiry", "মেয়াদ শেষ"), expiry && !isNaN(+expiry) ? expiry.toLocaleDateString(loc, { month: "long", year: "numeric" }) : m.kc_expiry],
    ["MRP", m.kc_mrp ? `৳${Number(m.kc_mrp).toLocaleString("en-IN")}` : null],
    [CODE, product.variants?.[0]?.sku],
  ]
  const blocks = [
    { kind: "who", title: t("Who can use it", "কারা ব্যবহার করবেন"), body: m.kc_who, bg: "bg-white" },
    { kind: "use", title: t("How to use", "ব্যবহারের নিয়ম"), body: m.kc_how_to_use, bg: "bg-blk-lime" },
    { kind: "ingredients", title: t("Ingredients", "উপাদান"), body: m.kc_ingredients, bg: "bg-blk-paper" },
    { kind: "warnings", title: t("Warnings", "সতর্কতা"), body: m.kc_warnings, bg: "kc-light bg-amber-100" },
  ].filter((b) => b.body)
  // on computers the ingredients get their own card beside the facts, and how to use / who can use it / warnings become three cards
  const ingredients = blocks.find((b) => b.kind === "ingredients")
  const guide = blocks.filter((b) => b.kind !== "ingredients")
  const found = facts.filter(([, v]) => v)
  // a product code on its own is not worth a panel
  const shown = found.some(([k]) => k !== CODE) ? found : []
  const labelNote = product.categories?.some((c) => /supplement|vitamin/i.test(c.handle || ""))
    ? t(
        "Always read the label. Supplements are not a substitute for a varied diet or medical advice.",
        "ব্যবহারের আগে লেবেল পড়ে নিন। সাপ্লিমেন্ট সুষম খাবার বা ডাক্তারের পরামর্শের বিকল্প নয়।"
      )
    : t("Always read the label.", "ব্যবহারের আগে লেবেল পড়ে নিন।")
  const highlights = benefitLines(m.kc_highlights)

  const rows: { title: string; icon: IconName; tint: string; body: React.ReactNode }[] = [
    {
      title: t("Description", "বিবরণ"),
      icon: "file",
      tint: "bg-blk-green text-white",
      body: <Description text={product.description} testId="product-description-mobile" />,
    },
    ...(highlights.length
      ? [
          {
            title: t("Highlights", "বিশেষ দিক"),
            icon: "sparkle" as IconName,
            tint: "bg-blk-lime text-blk-ink",
            body: (
              <ul className="grid gap-2">
                {highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Icon name="check" size={18} className="mt-0.5 shrink-0 text-blk-leaf" />
                    <span>{benefitParts(h).title}</span>
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
    ...blocks.map((b) => ({
      title: b.title,
      icon: (b.kind === "who" ? "user" : b.kind === "use" ? "info" : b.kind === "ingredients" ? "pill" : "alert") as IconName,
      tint: b.kind === "use" ? "bg-blk-green text-white" : b.kind === "ingredients" ? "bg-blk-ink text-white" : "bg-blk-lime text-blk-ink",
      body: <Lines text={b.body} />,
    })),
    ...(shown.length
      ? [
          {
            title: t("Product facts", "পণ্যের তথ্য"),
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
                <p className="mt-2 text-[14px] text-blk-ink/70">{labelNote}</p>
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
        <SectionHead title={t("About this product", "পণ্য সম্পর্কে")} />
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
    <div className="hidden gap-10 small:grid">
      <div>
        <h3 className="kc-shout text-[36px] small:text-[44px]">{t("About this product", "পণ্য সম্পর্কে")}</h3>
        <div className="mt-4 text-[16px] leading-relaxed text-blk-ink/85">
          <Description text={product.description} testId="product-description" />
        </div>
      </div>

      {(ingredients || shown.length > 0) && (
        // what is inside (the ingredients) next to the compliance facts; either one alone takes the whole row
        <div className={`grid items-start gap-4 ${ingredients && shown.length > 0 ? "medium:grid-cols-[1.2fr_1fr]" : ""}`}>
          {ingredients && (
            <div className="rounded-[26px] border border-blk-ink/15 bg-white p-6">
              <h4 className="mb-2 text-[22px] font-black">{ingredients.title}</h4>
              <ul className="text-[16px]">
                {benefitLines(ingredients.body).map((l, i) => {
                  const g = ingredientParts(l)
                  return g.note ? (
                    <li key={i} className="grid gap-x-4 border-t border-blk-ink/15 py-3.5 first:border-0 medium:grid-cols-[160px_1fr]">
                      <b>{g.name}</b>
                      <span className="text-blk-ink/70">{g.note}</span>
                    </li>
                  ) : (
                    <li key={i} className="border-t border-blk-ink/15 py-3.5 font-bold first:border-0">{g.name}</li>
                  )
                })}
              </ul>
            </div>
          )}
          {shown.length > 0 && (
            <div className="rounded-[26px] border border-blk-ink/15 bg-white p-6">
              <h4 className="mb-2 text-[22px] font-black">{t("Product facts", "পণ্যের তথ্য")}</h4>
              <dl>
                {shown.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-t border-blk-ink/15 py-3 text-[15px] first:border-0">
                    <dt className="text-blk-ink/70">{k}</dt>
                    <dd className="text-right font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 border-t border-blk-ink/15 pt-3 text-[14px] text-blk-ink/70">{labelNote}</p>
            </div>
          )}
        </div>
      )}

      {guide.length > 0 && (
        <div className="grid gap-4 medium:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]">
          {guide.map((b) => (
            <article key={b.title} className={`grid content-start gap-2 rounded-[22px] p-5 text-[16px] leading-relaxed ${b.kind === "warnings" ? "kc-light bg-amber-100" : "bg-blk-paper"}`}>
              <h4 className="text-[20px] font-black">{b.title}</h4>
              <Lines text={b.body} />
            </article>
          ))}
        </div>
      )}
    </div>
    </>
  )
}
