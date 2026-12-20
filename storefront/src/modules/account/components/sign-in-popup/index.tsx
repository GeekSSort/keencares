"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import NativeDialog from "@modules/common/components/native-dialog"
import X from "@modules/common/icons/x"
import dynamic from "next/dynamic"
import { useState } from "react"

// the forms load on the first tap, so the header carries none of their code
const AuthPanel = dynamic(() => import("@modules/account/templates/login-template").then((m) => m.AuthPanel), {
  ssr: false,
  loading: () => <div className="h-[420px] rounded-2xl kc-shimmer" aria-hidden />,
})

/**
 * The header's "Login/sign up": opens sign-in and create-account in a popup over the page the shopper is on, and closes it once they
 * are in (the page is drawn again for them, so the header shows their name and they stay where they were). It is still a link to
 * `/account`: a new tab, a middle click, or a browser without JavaScript gets the sign-in page as before.
 */
export default function SignInPopupLink({ className, children }: { className: string; children: React.ReactNode }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <LocalizedClientLink
        href="/account"
        className={className}
        data-testid="nav-account-link"
        aria-haspopup="dialog"
        data-opens-popup // the top progress bar leaves it alone
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return // open the page in a new tab or window as asked
          e.preventDefault()
          setOpen(true)
        }}
      >
        {children}
      </LocalizedClientLink>
      {open && (
        <NativeDialog
          onClose={() => setOpen(false)}
          closedBy="closerequest" // a tap outside must not throw away a half-typed form; Esc and the close button do
          aria-labelledby="sign-in-title"
          data-testid="sign-in-popup"
          className="mx-auto my-auto h-fit max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[480px] overflow-y-auto rounded-[28px] bg-white p-8 text-left text-blk-ink shadow-[0_24px_64px_rgba(14,40,26,0.25)] backdrop:backdrop-blur-sm open:block motion-safe:animate-kc-pop"
        >
          <button
            type="button"
            onClick={(e) => (e.currentTarget.closest("dialog") as HTMLDialogElement | null)?.close()}
            aria-label={t("Close", "বন্ধ করুন")}
            className="absolute right-5 top-[34px] flex h-11 w-11 items-center justify-center rounded-full text-blk-ink/70 transition-colors hover:bg-blk-sage hover:text-blk-ink"
          >
            <X size={20} />
          </button>
          <AuthPanel popup onDone={() => setOpen(false)} />
        </NativeDialog>
      )}
    </>
  )
}
