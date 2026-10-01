"use client"

import { Dialog, DialogPanel, Transition, TransitionChild } from "@headlessui/react"
import { Fragment, useState } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { themeFor } from "@lib/util/category-theme"
import { CloseIcon, MenuIcon } from "@modules/common/icons/kc-icons"

type SideMenuProps = {
  categories: { name: string; handle: string }[]
}

const SideMenu = ({ categories }: SideMenuProps) => {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-x-2 text-blk-ink"
        data-testid="nav-menu-button"
        aria-label="Open menu"
      >
        <MenuIcon />
      </button>

      <Transition show={open} as={Fragment}>
        <Dialog onClose={close} className="relative z-[60]">
          <TransitionChild
            as={Fragment}
            enter="transition-opacity duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-blk-ink/50" aria-hidden />
          </TransitionChild>
          <TransitionChild
            as={Fragment}
            enter="transition-transform duration-200 ease-out"
            enterFrom="-translate-x-full"
            enterTo="translate-x-0"
            leave="transition-transform duration-150 ease-in"
            leaveFrom="translate-x-0"
            leaveTo="-translate-x-full"
          >
            <DialogPanel
              className="fixed inset-y-0 left-0 w-[86%] max-w-sm bg-white flex flex-col"
              data-testid="nav-menu-popup"
            >
              <div className="flex items-center justify-between h-16 px-5 border-b border-kc-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/keencares-logo.svg" alt="KeenCares" className="h-8 w-auto" />
                <button onClick={close} aria-label="Close menu" data-testid="close-menu-button">
                  <CloseIcon />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-5 py-6">
                <ul className="flex flex-col gap-2">
                  {categories.map((c, i) => {
                    const t = themeFor(c.handle)
                    return (
                      <li key={c.handle} className="motion-safe:animate-kc-fade-up" style={{ animationDelay: `${0.04 * i}s`, animationDuration: "0.4s" }}>
                        <LocalizedClientLink
                          href={`/categories/${c.handle}`}
                          onClick={close}
                          className="kc-shout flex items-center justify-between rounded-2xl px-4 py-3.5 text-[28px]"
                          style={{ background: t.bg, color: t.fg }}
                        >
                          {c.name}
                          <span aria-hidden className="text-[22px]">→</span>
                        </LocalizedClientLink>
                      </li>
                    )
                  })}
                </ul>
                <ul className="flex flex-col gap-y-4 mt-8 text-[16px] font-semibold">
                  <li>
                    <LocalizedClientLink href="/store" onClick={close} className="text-kc-ink">
                      Shop all products
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <LocalizedClientLink href="/bundles" onClick={close} className="inline-flex rounded-full bg-blk-lime px-3 py-1 font-black text-blk-ink">
                      Bundles &amp; combo offers
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <LocalizedClientLink href="/track" onClick={close} className="text-blk-ink">
                      Track your order
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <LocalizedClientLink href="/blog" onClick={close} className="text-blk-ink">
                      Blog
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <LocalizedClientLink href="/account" onClick={close} className="text-kc-ink" data-testid="account-link">
                      My account and orders
                    </LocalizedClientLink>
                  </li>
                  <li>
                    <LocalizedClientLink href="/cart" onClick={close} className="text-kc-ink" data-testid="cart-link">
                      Cart
                    </LocalizedClientLink>
                  </li>
                </ul>
              </nav>
              <p className="px-5 py-4 text-[13px] text-kc-muted border-t border-kc-line">
                Cash on delivery all over Bangladesh
              </p>
            </DialogPanel>
          </TransitionChild>
        </Dialog>
      </Transition>
    </>
  )
}

export default SideMenu
