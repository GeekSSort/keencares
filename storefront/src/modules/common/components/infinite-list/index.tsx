"use client"

import { useT } from "@lib/i18n/client"
import { pillClass } from "@modules/common/components/pill"
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react"

export type Batch = { nodes: ReactNode; done: boolean }

/**
 * A list with no pages. The first batch is drawn by the server (so it is there at once and search engines see it); the next ones are
 * fetched as the shopper nears the bottom. `load(n)` is a server action that returns the nth batch (the first batch is 1, so the
 * first call is 2) already drawn as `<li>`s, and whether it was the last. A "Show more" button does the same by hand, so the list also
 * works without scrolling (keyboard, screen reader, a browser that blocks the observer).
 */
export default function InfiniteList({
  initial,
  initialDone,
  load,
  className,
  testId,
  endLabel,
}: {
  /** the first batch: `<li>` elements */
  initial: ReactNode
  initialDone: boolean
  load: (batch: number) => Promise<Batch>
  /** classes of the `<ul>` */
  className: string
  testId?: string
  /** shown under the list once everything is loaded, e.g. "That is every product" */
  endLabel?: string
}) {
  const t = useT()
  const [chunks, setChunks] = useState<{ n: number; nodes: ReactNode }[]>([])
  const [done, setDone] = useState(initialDone)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const next = useRef(2)
  const running = useRef(false)
  const sentinel = useRef<HTMLDivElement>(null)

  const more = useCallback(async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setFailed(false)
    const n = next.current
    try {
      const r = await load(n)
      next.current = n + 1
      setChunks((c) => [...c, { n, nodes: r.nodes }])
      setDone(r.done)
    } catch {
      setFailed(true)
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [load])

  useEffect(() => {
    const el = sentinel.current
    if (!el || done || failed) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && more(), { rootMargin: "900px 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [done, failed, more, chunks.length])

  return (
    <>
      <ul className={className} data-testid={testId}>
        {initial}
        {chunks.map((c) => (
          <Fragment key={c.n}>{c.nodes}</Fragment>
        ))}
      </ul>
      <div ref={sentinel} aria-hidden className="h-px w-full" />
      <div className="mt-8 flex justify-center" aria-live="polite">
        {!done && (
          <button
            type="button"
            onClick={more}
            disabled={busy}
            data-testid="load-more"
            className={pillClass({ variant: "outline", size: "xl", className: "bg-white transition-colors hover:bg-blk-ink hover:text-white disabled:opacity-60" })}
          >
            {busy ? t("Loading…", "লোড হচ্ছে…") : failed ? t("Could not load. Try again", "লোড হয়নি। আবার চেষ্টা করুন") : t("Show more", "আরও দেখুন")}
          </button>
        )}
        {done && endLabel && <p className="text-[14px] font-semibold text-blk-ink/70">{endLabel}</p>}
      </div>
    </>
  )
}
