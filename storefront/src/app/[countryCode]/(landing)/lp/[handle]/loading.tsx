/** While the page is drawn: a screen-tall placeholder in the page's colours (a short one would let the footer jump). */
export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-[#FAF8F4] px-4 pt-20" aria-busy="true">
      <div className="mx-auto max-w-[520px] space-y-4">
        <div className="kc-shimmer h-10 w-4/5 rounded-xl" />
        <div className="kc-shimmer aspect-square w-full rounded-[24px]" />
        <div className="kc-shimmer h-14 w-full rounded-full" />
      </div>
    </div>
  )
}
