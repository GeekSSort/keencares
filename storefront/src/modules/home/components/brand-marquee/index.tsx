import LocalizedClientLink from "@modules/common/components/localized-client-link"

// Black ticker with lime brand names. Hover pauses it so a brand can be clicked.
export default function BrandMarquee({ brands }: { brands: { title: string; handle: string }[] }) {
  if (!brands.length) return null
  const base = Array.from({ length: Math.max(1, Math.ceil(12 / brands.length)) }, () => brands).flat()
  const loop = [...base, ...base]

  return (
    <section aria-label="Brands we carry" className="kc-light group overflow-hidden small:border-y-2 border-blk-ink bg-blk-ink">
      <ul className="flex w-max items-center py-2.5 small:py-4 motion-safe:animate-kc-marquee group-hover:[animation-play-state:paused]">
        {loop.map((b, i) => (
          <li key={`${b.handle}-${i}`} aria-hidden={i >= base.length} className="flex items-center">
            <LocalizedClientLink
              href={`/collections/${b.handle}`}
              tabIndex={i >= base.length ? -1 : undefined}
              className="kc-shout px-4 small:px-6 text-[20px] small:text-[44px] text-blk-lime transition-colors hover:text-white"
            >
              {b.title}
            </LocalizedClientLink>
            <svg className="h-4 w-4 shrink-0 text-blk-green small:h-[26px] small:w-[26px]" width="26" height="26" viewBox="0 0 24 24" aria-hidden>
              <path fill="currentColor" d="M12 0l2.6 8.4L23 6l-6 6 6 6-8.4-2.4L12 24l-2.6-8.4L1 18l6-6-6-6 8.4 2.4z" />
            </svg>
          </li>
        ))}
      </ul>
    </section>
  )
}
