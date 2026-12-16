/**
 * The small KeenCares logo in the bottom-left corner of a product photo (the owner's request, 16 Dec 2026; admin Shop settings >
 * "Banner picture, logo on photos, % sticker" switches it off). It is drawn by the website over the picture: the uploaded files are
 * never changed, so Google Shopping and Facebook product catalogues, which refuse logos on a product's main image, still get clean
 * pictures. Bottom-left because the other corners are taken: the "% Off" / "Sold out" sticker top-left, "+ Add" bottom-right on a card,
 * the photo counter on the product page and ad pages.
 *
 * Put it inside the photo's `relative` box. `size`: "card" for a product card, "stage" for the big photo of a product page or an ad
 * page. The pill is a fixed white (never `bg-white`, which turns dark in dark mode) so the logo reads on every photo colour.
 * No hooks, so server and client components can both draw it.
 */
export default function PhotoMark({ size = "card", className = "" }: { size?: "card" | "stage"; className?: string }) {
  const box =
    size === "stage"
      ? "bottom-4 left-4 px-2.5 py-1.5 small:bottom-5 small:left-5 small:px-3 small:py-2"
      : "bottom-2 left-2 px-1.5 py-1 small:bottom-3 small:left-3 small:px-2"
  const logo = size === "stage" ? "h-[18px] small:h-6" : "h-3 small:h-[15px]"
  return (
    <span
      aria-hidden
      data-photo-mark
      className={`pointer-events-none absolute z-[1] flex items-center rounded-full bg-[rgba(255,255,255,0.88)] shadow-[0_1px_4px_rgba(14,40,26,0.12)] ${box} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG that is the same file on every card: the browser fetches it once */}
      <img src="/keencares-logo.svg" alt="" width={2000} height={567} draggable={false} className={`${logo} w-auto`} />
    </span>
  )
}
