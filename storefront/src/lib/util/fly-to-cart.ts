/** Tells the rest of the page that something really was added to the bag (the analytics "add to cart" listens to this, and only to this). */
export const announceAdded = () => window.dispatchEvent(new Event("kc:cart-added"))

/**
 * Flies a copy of `img` into the header bag, then bumps the bag. Skipped for reduced motion. Called after a successful add it also
 * announces the add; a caller that flies the picture at the tap, before the server has answered (the product card's Add button), passes
 * `announce: false` and calls `announceAdded()` itself once the add has really succeeded.
 */
export function flyToCart(img: HTMLImageElement | null | undefined, opts: { announce?: boolean } = {}) {
  const bump = () => {
    navigator.vibrate?.(12) // small haptic tick on Android
    window.dispatchEvent(new Event("kc:cart-bump"))
    if (opts.announce !== false) announceAdded()
  }
  if (!img || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return bump()
  const target = document.querySelector("[data-cart-target]")
  if (!target) return bump()
  const from = img.getBoundingClientRect()
  const to = target.getBoundingClientRect()
  const clone = img.cloneNode(true) as HTMLImageElement
  Object.assign(clone.style, {
    position: "fixed", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    objectFit: "contain", zIndex: "100", pointerEvents: "none", borderRadius: "24px", background: "#FFFFFF", transform: "none",
  })
  document.body.appendChild(clone)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  clone
    .animate(
      [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 80}px) scale(0.5)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.4 },
      ],
      { duration: 750, easing: "cubic-bezier(0.5, 0, 0.3, 1)" }
    )
    .finished.then(() => {
      clone.remove()
      bump()
    })
}
