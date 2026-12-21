"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import type { Faq, FaqTopic } from "@lib/util/product-faq"
import { useState } from "react"
import { faqId } from "@lib/tracking/events"

const LIMIT = 8

/**
 * The questions as fold-outs, one open at a time (the browser's own exclusive accordion: `<details name>`; a browser without it just lets
 * several stay open). Topic chips (shown when there are at least two topics and five questions) narrow the list; the first answer is open.
 * Every answer is real text in the page, so the search-engine markup and the page always say the same thing.
 */
export default function FaqList({
  items,
  topicLabels,
  linkLabels,
  allLabel,
  moreLabel,
  listLabel,
  filterLabel,
}: {
  items: Faq[]
  topicLabels: Record<FaqTopic, string>
  linkLabels: Record<"delivery" | "returns", string>
  allLabel: string
  /** "More questions" with a {n} where the number goes */
  moreLabel: string
  listLabel: string
  filterLabel: string
}) {
  const [topic, setTopic] = useState<"all" | FaqTopic>("all")
  const [all, setAll] = useState(false)
  const topics = (["product", "delivery", "returns"] as FaqTopic[]).filter((k) => items.some((i) => i.topic === k))
  const filtered = topic === "all" ? items : items.filter((i) => i.topic === topic)
  const shown = all || filtered.length <= LIMIT ? filtered : filtered.slice(0, LIMIT)
  const chips: { key: "all" | FaqTopic; label: string; n: number }[] = [
    { key: "all", label: allLabel, n: items.length },
    ...topics.map((k) => ({ key: k, label: topicLabels[k], n: items.filter((i) => i.topic === k).length })),
  ]
  // a native exclusive accordion groups its fold-outs by this name
  const group = { name: "kc-faq" }

  return (
    <>
      {topics.length >= 2 && items.length >= 5 && (
        <div role="group" aria-label={filterLabel} className="mb-4 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={topic === c.key}
              onClick={() => setTopic(c.key)}
              className={`inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[15px] font-bold transition-colors ${topic === c.key ? "border-blk-ink bg-blk-ink text-white" : "border-blk-ink/15 bg-white hover:bg-blk-paper"}`}
            >
              {c.label}
              <span className={`text-[12px] ${topic === c.key ? "text-white/70" : "text-blk-ink/70"}`}>{c.n}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="grid border-t border-blk-ink/15" aria-label={listLabel}>
        {shown.map((x, i) => (
          <li key={`${topic}-${x.q}`} className="border-b border-blk-ink/15">
            <details {...group} open={i === 0} data-faq={faqId(x.q, i)} data-faq-context="pdp" className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[16px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-blk-green [&::-webkit-details-marker]:hidden">
                <span>{x.q}</span>
                <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blk-paper text-[20px] font-semibold leading-none text-blk-ink/70 group-open:hidden">+</span>
                <span aria-hidden className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blk-ink text-[20px] font-semibold leading-none text-white group-open:flex">–</span>
              </summary>
              <div className="pb-4 text-[16px] leading-relaxed text-blk-ink/75">
                <p>{x.a}</p>
                {x.link && (
                  <LocalizedClientLink href={`/${x.link}`} className="mt-2 inline-flex min-h-11 items-center font-bold text-blk-leaf underline underline-offset-4">
                    {linkLabels[x.link]}
                  </LocalizedClientLink>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
      {filtered.length > LIMIT && !all && (
        <button type="button" onClick={() => setAll(true)} className="mt-3 inline-flex min-h-11 items-center font-bold text-blk-leaf underline underline-offset-4">
          {moreLabel.replace("{n}", String(filtered.length - LIMIT))}
        </button>
      )}
    </>
  )
}
