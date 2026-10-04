"use client"

import { clx } from "@medusajs/ui"
import { useT } from "@lib/i18n/client"
import { Icon } from "@modules/common/icons/kc-icons"
import { useListNav } from "@modules/store/components/list-nav"
import { usePathname, useSearchParams } from "next/navigation"

export function Pagination({
  page,
  totalPages,
  'data-testid': dataTestid
}: {
  page: number
  totalPages: number
  'data-testid'?: string
}) {
  const t = useT()
  const { go, busy } = useListNav()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // the address of page p with the current filters kept; page 1 is the plain address
  const hrefFor = (p: number) => {
    const params = new URLSearchParams(searchParams)
    if (p > 1) params.set("page", String(p))
    else params.delete("page")
    const query = params.toString()
    return query ? `${pathname}?${query}` : pathname
  }

  // Helper function to generate an array of numbers within a range
  const arrayRange = (start: number, stop: number) =>
    Array.from({ length: stop - start + 1 }, (_, index) => start + index)

  // Function to handle page changes
  const handlePageChange = (newPage: number) => {
    go((params) => params.set("page", newPage.toString()), true)
  }

  // A page number is a real link, so search engines can walk from page 1 to every product (most products are only
  // linked from page 2 onwards). A click still changes the page in place, without a full reload.
  const renderPageButton = (
    p: number,
    label: string | number,
    isCurrent: boolean
  ) => {
    const className = clx(
      "flex h-11 min-w-11 items-center justify-center rounded-full border-2 px-3 text-[16px] font-bold tabular-nums transition-colors",
      isCurrent ? "border-blk-ink bg-blk-ink text-white" : "border-transparent text-blk-ink/70 hover:border-blk-ink hover:text-blk-ink"
    )
    return isCurrent ? (
      <span key={p} aria-current="page" className={className}>{label}</span>
    ) : (
      <a
        key={p}
        href={hrefFor(p)}
        aria-label={t(`Page ${label}`, `পাতা ${label}`)}
        className={className}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return // let "open in new tab" work
          e.preventDefault()
          handlePageChange(p)
        }}
      >
        {label}
      </a>
    )
  }

  // Function to render ellipsis
  const renderEllipsis = (key: string) => (
    <span
      key={key}
      className="flex h-11 items-center px-1 text-[16px] font-bold text-blk-ink/70 cursor-default"
    >
      ...
    </span>
  )

  // Function to render page buttons based on the current page and total pages
  const renderPageButtons = () => {
    const buttons = []

    if (totalPages <= 7) {
      // Show all pages
      buttons.push(
        ...arrayRange(1, totalPages).map((p) =>
          renderPageButton(p, p, p === page)
        )
      )
    } else {
      // Handle different cases for displaying pages and ellipses
      if (page <= 4) {
        // Show 1, 2, 3, 4, 5, ..., lastpage
        buttons.push(
          ...arrayRange(1, 5).map((p) => renderPageButton(p, p, p === page))
        )
        buttons.push(renderEllipsis("ellipsis1"))
        buttons.push(
          renderPageButton(totalPages, totalPages, totalPages === page)
        )
      } else if (page >= totalPages - 3) {
        // Show 1, ..., lastpage - 4, lastpage - 3, lastpage - 2, lastpage - 1, lastpage
        buttons.push(renderPageButton(1, 1, 1 === page))
        buttons.push(renderEllipsis("ellipsis2"))
        buttons.push(
          ...arrayRange(totalPages - 4, totalPages).map((p) =>
            renderPageButton(p, p, p === page)
          )
        )
      } else {
        // Show 1, ..., page - 1, page, page + 1, ..., lastpage
        buttons.push(renderPageButton(1, 1, 1 === page))
        buttons.push(renderEllipsis("ellipsis3"))
        buttons.push(
          ...arrayRange(page - 1, page + 1).map((p) =>
            renderPageButton(p, p, p === page)
          )
        )
        buttons.push(renderEllipsis("ellipsis4"))
        buttons.push(
          renderPageButton(totalPages, totalPages, totalPages === page)
        )
      }
    }

    return buttons
  }

  const step =
    "flex h-12 min-w-[112px] items-center justify-center gap-1 rounded-full px-4 text-[16px] font-semibold transition active:scale-[0.97] disabled:opacity-35 disabled:active:scale-100"

  // Render the component
  return (
    <>
      {busy}
      {/* Phones: big previous / next buttons */}
      <nav className="mt-8 flex w-full items-center justify-between gap-3 small:hidden" aria-label={t("Pagination", "পাতা বদলান")}>
        <button type="button" className={`${step} bg-blk-paper text-blk-ink`} disabled={page <= 1} onClick={() => handlePageChange(page - 1)}>
          <Icon name="back" size={18} />
          {t("Previous", "আগের")}
        </button>
        <span className="text-[14px] tabular-nums text-blk-ink/70">
          {t(`${page} of ${totalPages}`, `${totalPages}-এর ${page}`)}
        </span>
        <button type="button" className={`${step} bg-blk-ink text-white`} disabled={page >= totalPages} onClick={() => handlePageChange(page + 1)}>
          {t("Next", "পরের")}
          <Icon name="forward" size={18} />
        </button>
      </nav>
      <div className="hidden justify-center w-full mt-12 small:flex">
        <div className="flex items-center gap-1.5" data-testid={dataTestid}>
          <button type="button" aria-label={t("Previous page", "আগের পাতা")} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink transition-colors hover:bg-blk-ink hover:text-white disabled:pointer-events-none disabled:opacity-30" disabled={page <= 1} onClick={() => handlePageChange(page - 1)}>
            <Icon name="back" size={18} />
          </button>
          {renderPageButtons()}
          <button type="button" aria-label={t("Next page", "পরের পাতা")} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink transition-colors hover:bg-blk-ink hover:text-white disabled:pointer-events-none disabled:opacity-30" disabled={page >= totalPages} onClick={() => handlePageChange(page + 1)}>
            <Icon name="forward" size={18} />
          </button>
        </div>
      </div>
    </>
  )
}
