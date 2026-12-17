"use client"

import { addedSince, lastAddAt, usePendingAdds, type PendingLine } from "@lib/util/bag-store"
import { useRouter } from "next/navigation"
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react"
import PendingLines from "./pending-lines"

/**
 * The Bag page is drawn on the server, and a shopper who taps Bag straight after Add can get a page read before that add landed (the add takes
 * 2 to 3 seconds on the live shop, the page about one). This shows the products still on their way as rows marked "Adding...", and once the
 * adds have landed, draws the page again if it is missing what they added (`addedSince` compares its lines with the add's own answer). The
 * rows stay until the new page is there, so the product never blinks out. One refresh per add at most, so a bag changed elsewhere cannot loop.
 *
 * `lines`: the page's lines as `"lineId:qty,..."`. `fallback` (the empty bag): what to show when nothing is on its way.
 */
export default function BagCatchUp({ lines, above = false, fallback }: { lines: string; above?: boolean; fallback?: ReactNode }) {
  const pending = usePendingAdds()
  const router = useRouter()
  const [refreshing, startRefresh] = useTransition()
  const [held, setHeld] = useState<PendingLine[]>([])
  const doneFor = useRef(0)

  useEffect(() => {
    if (pending.length) {
      setHeld(pending)
      return
    }
    const at = lastAddAt()
    if (at && at !== doneFor.current && addedSince(lines)) {
      doneFor.current = at
      startRefresh(() => router.refresh())
    }
  }, [pending, lines, router])

  const shown = pending.length ? pending : refreshing ? held : []
  if (fallback !== undefined) {
    if (!shown.length) return <>{fallback}</>
    return (
      <div className="mt-4 rounded-2xl bg-white px-4 small:rounded-[28px] small:border-2 small:border-blk-ink small:px-6">
        <PendingLines lines={shown} />
      </div>
    )
  }
  return <PendingLines lines={shown} above={above} />
}
