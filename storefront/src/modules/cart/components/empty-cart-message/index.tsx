import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { BagIcon } from "@modules/common/icons/kc-icons"

const EmptyCartMessage = () => (
  <>
    {/* phones: calm empty state */}
    <div className="flex flex-col items-center px-6 pb-10 pt-16 text-center motion-safe:animate-kc-fade-up small:hidden">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-blk-green/10 text-blk-green"><BagIcon size={36} /></span>
      <p className="mt-5 text-[20px] font-bold">Your bag is empty</p>
      <p className="mt-1 text-[15px] text-blk-ink/60">Original health, beauty and baby care, cash on delivery.</p>
      <LocalizedClientLink href="/store" className="mt-7 flex h-[50px] w-full max-w-[320px] items-center justify-center rounded-[14px] bg-blk-green text-[17px] font-semibold text-white transition-transform active:scale-[0.98]">
        Start shopping
      </LocalizedClientLink>
    </div>

    <div className="hidden flex-col items-center py-16 text-center small:flex" data-testid="empty-cart-message">
      <div className="relative">
        <span className="absolute -left-10 -top-4 h-14 w-14 rounded-full bg-blk-rose" />
        <span className="absolute -right-8 bottom-0 h-10 w-10 rounded-full bg-blk-sky" />
        <span className="relative flex h-36 w-36 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime shadow-[6px_6px_0_rgb(var(--kc-shadow))]"><BagIcon size={64} /></span>
      </div>
      <h2 className="kc-shout mt-8 text-[48px] small:text-[64px]">Nothing here yet</h2>
      <p className="mt-2 max-w-md text-[17px] text-blk-ink/70">Your bag is empty. Find original supplements, skincare and baby care — delivered with cash on delivery.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LocalizedClientLink href="/store" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white transition-transform hover:-translate-y-0.5">Shop all products</LocalizedClientLink>
        <LocalizedClientLink href="/bundles" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-bold transition-transform hover:-translate-y-0.5">See bundle offers</LocalizedClientLink>
      </div>
    </div>
  </>
)

export default EmptyCartMessage
