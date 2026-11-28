"use client"

import { useShop } from "@modules/common/components/shop-details"
import { useT } from "@lib/i18n/client"
import { Icon } from "@modules/common/icons/kc-icons"

type Mode = "buy" | "choose" | "notify" | "restricted"

const base =
  "flex h-[50px] short:h-11 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[16px] font-bold transition-[transform,opacity,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100"
const primary = `${base} bg-blk-green text-white`
const secondary = `${base} bg-blk-paper text-blk-leaf`

/**
 * Phones only. iOS-style sticky action bar at the very bottom (the tab bar is
 * hidden on product pages): price on the left, the screen's primary actions on
 * the right. Visible from the first frame.
 */
export default function MobileBuyBar({
  price,
  was,
  mode,
  canBuy,
  busy,
  added,
  phone,
  whatsapp,
  onAdd,
  onBuy,
  onChoose,
  onNotify,
}: {
  price?: string
  was?: string | null
  mode: Mode
  canBuy: boolean
  busy: "cart" | "buy" | null
  added: boolean
  phone?: string
  whatsapp?: string
  onAdd: () => void
  onBuy: () => void
  onChoose: () => void
  onNotify: () => void
}) {
  const t = useT()
  const shop = useShop()
  const tel = phone || shop.phone
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-blk-ink/10 bg-white/85 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2.5 short:pb-[max(env(safe-area-inset-bottom),6px)] short:pt-1.5 backdrop-blur-xl backdrop-saturate-150 motion-safe:animate-[kc-sheet-up_.45s_cubic-bezier(0.16,1,0.3,1)_both] small:hidden"
      data-testid="mobile-buy-bar"
    >
      <div className="flex items-center gap-3">
        {mode === "restricted" ? (
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold leading-tight">{t("Prescription item", "প্রেসক্রিপশনের ওষুধ")}</p>
            <p className="text-[14px] leading-tight text-blk-ink/70">{t("Order by phone", "ফোনে অর্ডার করুন")}</p>
          </div>
        ) : (
          <div className="min-w-0 shrink-0">
            {price ? (
              <p className="text-[20px] font-extrabold leading-tight tabular-nums">{price}</p>
            ) : (
              <span className="block h-5 w-16 rounded bg-blk-paper motion-safe:animate-pulse" />
            )}
            {was && <p className="text-[14px] leading-tight text-blk-ink/70 line-through tabular-nums">{was}</p>}
          </div>
        )}

        <div className="flex min-w-0 flex-1 justify-end gap-2">
          {mode === "restricted" ? (
            <>
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noreferrer" className={`${secondary} max-w-[130px]`}>
                  WhatsApp
                </a>
              )}
              {tel && (
                <a href={`tel:${tel}`} className={`${primary} max-w-[170px]`}>
                  <Icon name="phone" size={18} className="shrink-0" />
                  {t("Call to order", "কল করে অর্ডার")}
                </a>
              )}
            </>
          ) : mode === "notify" ? (
            <button type="button" onClick={onNotify} className={primary}>
              <Icon name="alert" size={18} className="shrink-0" />
              {t("Notify me", "স্টকে এলে জানান")}
            </button>
          ) : mode === "choose" ? (
            <button type="button" onClick={onChoose} className={primary}>
              {t("Choose an option", "অপশন বেছে নিন")}
            </button>
          ) : (
            <>
              <button type="button" onClick={onAdd} disabled={!canBuy || !!busy} className={secondary} aria-live="polite">
                {busy === "cart" ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-blk-green/30 border-t-blk-green" aria-label={t("Adding", "যোগ হচ্ছে")} />
                ) : added ? (
                  <span className="inline-flex items-center gap-1 motion-safe:animate-kc-pop">
                    <Icon name="check" size={18} className="shrink-0" />
                    {t("Added", "যোগ হয়েছে")}
                  </span>
                ) : (
                  t("Add to bag", "ব্যাগে যোগ")
                )}
              </button>
              <button type="button" onClick={onBuy} disabled={!canBuy || !!busy} className={primary}>
                {busy === "buy" ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-label={t("Going to checkout", "চেকআউটে যাচ্ছে")} /> : t("Buy now", "এখনই কিনুন")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
