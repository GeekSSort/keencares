import type { AdBlock, AdPic, AdTestimonial } from "@lib/util/ad-page"
import { textParts } from "@lib/util/ad-page"
import { canOptimise } from "@lib/util/banner-image"
import Image from "next/image"

/**
 * The owner's own long parts of an ad page (admin Ad pages > More information / More pictures / What customers said), in the way
 * Bangladeshi ad pages read on a phone: blocks that explain the product, big pictures one under another, and real customers' words.
 * Each part shows only when it has something in it. Pictures keep their own shape (their size is saved at upload), so nothing jumps.
 */

const CARD = "rounded-[22px] border border-[#0E281A]/10 bg-white p-5 small:p-6"

function Pic({ pic, sizes, alt = "", className = "" }: { pic: AdPic; sizes: string; alt?: string; className?: string }) {
  return <Image src={pic.src} alt={alt} width={pic.w} height={pic.h} sizes={sizes} className={`h-auto w-full ${className}`} unoptimized={!canOptimise(pic.src)} />
}

/** A block's text: lines as paragraphs, "-" lines as a list with green ticks. */
function BlockText({ text }: { text: string }) {
  return (
    <div className="mt-3 space-y-3 text-[17px] leading-relaxed text-[#0E281A]/85">
      {textParts(text).map((part, i) =>
        part.kind === "p" ? <p key={i}>{part.text}</p> : (
          <ul key={i} className="space-y-2">
            {part.items.map((item, j) => <li key={j} className="flex gap-2.5"><span className="mt-[3px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#00873F] text-[12px] font-bold text-white" aria-hidden>✓</span>{item}</li>)}
          </ul>
        ))}
    </div>
  )
}

/** Information blocks: heading, text and a picture; on a computer the picture sits beside the text, left and right in turn. */
export function InfoBlocks({ blocks, head }: { blocks: AdBlock[]; head: string }) {
  if (!blocks.length) return null
  return (
    <>
      {blocks.map((b, i) => (
        <section key={i} className={`${CARD} ${b.image && (b.title || b.text) ? "small:grid small:grid-cols-2 small:items-center small:gap-6" : ""}`} data-testid="ad-block">
          {b.image && (
            <div className={`overflow-hidden rounded-2xl bg-[#F3F6F1] ${b.title || b.text ? "mb-4 small:mb-0" : ""} ${i % 2 ? "small:order-2" : ""}`}>
              <Pic pic={b.image} sizes="(min-width: 1024px) 340px, 100vw" alt={b.title} />
            </div>
          )}
          {(b.title || b.text) && (
            <div>
              {b.title && <h2 className={`${head} text-[24px] leading-tight small:text-[28px]`}>{b.title}</h2>}
              {b.text && <BlockText text={b.text} />}
            </div>
          )}
        </section>
      ))}
    </>
  )
}

/** More pictures: the full width of the column, one under another, with no gaps between them (as a designed ad page reads). */
export function Gallery({ pics, title }: { pics: AdPic[]; title: string }) {
  if (!pics.length) return null
  return (
    <section aria-label={title} className="overflow-hidden rounded-[22px] border border-[#0E281A]/10 bg-white" data-testid="ad-gallery">
      {pics.map((p) => <Pic key={p.src} pic={p} sizes="(min-width: 768px) 720px, 100vw" className="block" />)}
    </section>
  )
}

/**
 * What customers said: screenshots of their messages and their typed words. A row to swipe on a phone (most of a card in view, the next one
 * peeking), two columns on a computer. A screenshot opens full size in a new tab to read it.
 */
export function Testimonials({ items, title, sub, open, head }: { items: AdTestimonial[]; title: string; sub: string; open: string; head: string }) {
  if (!items.length) return null
  return (
    <section className={CARD} aria-labelledby="ad-says" data-testid="ad-testimonials">
      <h2 id="ad-says" className={`${head} text-[26px] small:text-[32px]`}>{title}</h2>
      <p className="mt-1 text-[15px] text-[#0E281A]/70">{sub}</p>
      <ul className="-mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] small:mx-0 small:grid small:grid-cols-2 small:items-start small:overflow-visible small:px-0">
        {items.map((x, i) => (
          <li key={i} className="w-[78%] shrink-0 snap-center overflow-hidden rounded-2xl bg-[#F3F6F1] small:w-auto">
            {x.image && (
              <a href={x.image.src} target="_blank" rel="noreferrer" aria-label={open} className="block bg-white">
                <Pic pic={x.image} sizes="(min-width: 1024px) 340px, 78vw" />
              </a>
            )}
            {(x.text || x.name) && (
              <div className="p-4">
                {x.text && <p className={`text-[16px] leading-relaxed ${x.image ? "" : "before:mr-1 before:text-[28px] before:leading-none before:text-[#00873F] before:content-['“']"}`}>{x.text}</p>}
                {(x.name || x.place) && <p className="mt-2 text-[14px] font-semibold text-[#0E281A]/75">{[x.name, x.place].filter(Boolean).join(" · ")}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
