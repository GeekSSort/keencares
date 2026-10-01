import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"

const STEPS = ["Bag", "Details & payment", "Done"]

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative w-full bg-blk-paper small:min-h-screen">
      <header className="border-b-2 border-blk-ink bg-white">
        <nav className="content-container flex h-16 items-center justify-between gap-4 small:h-20">
          <LocalizedClientLink href="/cart" className="flex flex-1 basis-0 items-center gap-2 text-[14px] font-bold hover:text-blk-green" data-testid="back-to-cart-link">
            <span aria-hidden>←</span>
            <span className="hidden small:inline">Back to bag</span>
            <span className="small:hidden">Bag</span>
          </LocalizedClientLink>
          <LocalizedClientLink href="/" data-testid="store-link" aria-label="KeenCares home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/keencares-logo.svg" alt="KeenCares" className="h-9 w-auto small:h-11" />
          </LocalizedClientLink>
          <div className="flex flex-1 basis-0 items-center justify-end gap-1.5 text-[13px] font-bold text-blk-ink/70">
            <Icon name="lock" size={16} className="shrink-0" /><span className="hidden small:inline">Secure checkout</span>
          </div>
        </nav>
        <ol className="content-container hidden items-center gap-2 pb-4 small:flex" aria-label="Checkout progress">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2 text-[13px] font-bold">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-blk-ink text-[11px] ${i === 0 ? "bg-blk-green text-white" : i === 1 ? "bg-blk-lime" : "bg-white"}`}>{i === 0 ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className={i === 1 ? "" : "text-blk-ink/50"}>{s}</span>
              {i < STEPS.length - 1 && <span className="mx-2 h-0.5 w-10 bg-blk-ink/20" aria-hidden />}
            </li>
          ))}
        </ol>
      </header>
      <div className="relative" data-testid="checkout-container">{children}</div>
      <footer className="border-t-2 border-blk-ink/10 py-6 text-center text-[13px] text-blk-ink/60">
        Cash on delivery all over Bangladesh · bKash · Cards · 100% original products
      </footer>
    </div>
  )
}
