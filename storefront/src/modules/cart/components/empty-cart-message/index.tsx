import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BagIcon } from "@modules/common/icons/kc-icons"

const EmptyCartMessage = () => (
  <div className="flex flex-col items-center py-16 text-center" data-testid="empty-cart-message">
    <div className="relative">
      <span className="absolute -left-10 -top-4 h-14 w-14 rounded-full bg-blk-rose motion-safe:animate-kc-float" />
      <span className="absolute -right-8 bottom-0 h-10 w-10 rounded-full bg-blk-sky motion-safe:animate-kc-float [animation-delay:-2s]" />
      <span className="relative flex h-36 w-36 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime shadow-[6px_6px_0_#10201A]"><BagIcon size={64} /></span>
    </div>
    <h2 className="kc-shout mt-8 text-[48px] small:text-[64px]">Nothing here yet</h2>
    <p className="mt-2 max-w-md text-[17px] text-blk-ink/70">Your bag is empty. Find original supplements, skincare and baby care — delivered with cash on delivery.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">
      <LocalizedClientLink href="/store" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white transition-transform hover:-translate-y-0.5">Shop all products</LocalizedClientLink>
      <LocalizedClientLink href="/bundles" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-bold transition-transform hover:-translate-y-0.5">See bundle offers</LocalizedClientLink>
    </div>
  </div>
)

export default EmptyCartMessage
