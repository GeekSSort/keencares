"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import React, { useEffect, useRef, useState } from "react"
import { publicPath } from "@lib/util/country-path"
import { isPublicPath } from "@lib/util/page-cache"

/**
 * Use this component to create a Next.js `<Link />` that persists the current country code in the url,
 * without having to explicitly pass it as a prop.
 *
 * Prefetch on intent, not on sight: a link is prefetched when the shopper hovers it, touches it or tabs to it, never just because it is
 * on screen. Next's default prefetched every visible link, which made each page view send 25 to 56 requests that the server had to
 * render (about 0.6 s each, none cached). McMaster-Carr works the same way (it fetches only what is hovered), and the Next.js 16 guide
 * documents this pattern (`prefetch={active ? null : false}`). A touch starts the fetch about 100 to 300 ms before the tap ends, so a tap
 * still feels immediate. A caller that passes `prefetch` itself keeps that choice.
 *
 * A shop page (product, category, blog, info page: `isPublicPath`) that the mouse rests on for 120 ms, or that has keyboard focus, is
 * prefetched in FULL (`prefetch={true}`): the whole page in one request before the click, kept by the browser for 5 minutes, so the click
 * and any visit within those minutes need no trip to the server (each trip costs at least 0.25 s from Dhaka, measured 16 Dec 2026). The
 * pause keeps a mouse sweeping across a grid of cards from fetching every card. A touch keeps the light prefetch (a thumb scrolling a list
 * touches many cards), and personal pages (bag, account, checkout) never get a full one: a copy kept 5 minutes could show an old bag.
 */
const LocalizedClientLink = ({
  children,
  href,
  transitionTypes = ["nav-forward"],
  prefetch,
  onMouseEnter,
  onMouseLeave,
  onTouchStart,
  onFocus,
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  onClick?: React.MouseEventHandler<HTMLAnchorElement>
  passHref?: true
  /** view-transition direction; links go "forward" unless told otherwise (tabs use "nav-tab") */
  transitionTypes?: string[]
  /** leave unset for prefetch on intent (hover, touch, focus) */
  prefetch?: boolean | null
  onMouseEnter?: React.MouseEventHandler<HTMLAnchorElement>
  onMouseLeave?: React.MouseEventHandler<HTMLAnchorElement>
  onTouchStart?: React.TouchEventHandler<HTMLAnchorElement>
  onFocus?: React.FocusEventHandler<HTMLAnchorElement>
  [x: string]: any
}) => {
  const { countryCode } = useParams()
  // none: no prefetch yet; light: Next's normal prefetch (up to the loading screen); full: the whole page
  const [intent, setIntent] = useState<"none" | "light" | "full">("none")
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shopPage = isPublicPath(href.split(/[?#]/)[0] || "/")
  const raise = (to: "light" | "full") => setIntent((was) => (was === "full" ? was : to))
  useEffect(() => () => {
    if (rest.current) clearTimeout(rest.current)
  }, [])

  return (
    <Link
      href={publicPath(String(countryCode), href)}
      transitionTypes={transitionTypes}
      // null = Next's normal prefetch, which starts at once because a hovered or touched link is on screen
      prefetch={prefetch !== undefined ? prefetch : intent === "full" ? true : intent === "light" ? null : false}
      onMouseEnter={(e: React.MouseEvent<HTMLAnchorElement>) => {
        raise("light")
        if (shopPage && !rest.current) rest.current = setTimeout(() => raise("full"), 120)
        onMouseEnter?.(e)
      }}
      onMouseLeave={(e: React.MouseEvent<HTMLAnchorElement>) => {
        if (rest.current) clearTimeout(rest.current)
        rest.current = null
        onMouseLeave?.(e)
      }}
      onTouchStart={(e: React.TouchEvent<HTMLAnchorElement>) => {
        raise("light")
        onTouchStart?.(e)
      }}
      onFocus={(e: React.FocusEvent<HTMLAnchorElement>) => {
        raise(shopPage ? "full" : "light")
        onFocus?.(e)
      }}
      {...props}
    >
      {children}
    </Link>
  )
}

export default LocalizedClientLink
