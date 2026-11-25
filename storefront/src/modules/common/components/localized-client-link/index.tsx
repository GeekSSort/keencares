"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import React, { useState } from "react"
import { publicPath } from "@lib/util/country-path"

/**
 * Use this component to create a Next.js `<Link />` that persists the current country code in the url,
 * without having to explicitly pass it as a prop.
 *
 * Prefetch on intent, not on sight: a link is prefetched when the shopper hovers it, touches it or tabs to it, never just because it is
 * on screen. Next's default prefetched every visible link, which made each page view send 25 to 56 requests that the server had to
 * render (about 0.6 s each, none cached). McMaster-Carr works the same way (it fetches only what is hovered), and the Next.js 16 guide
 * documents this pattern (`prefetch={active ? null : false}`). A touch starts the fetch about 100 to 300 ms before the tap ends, so a tap
 * still feels immediate. A caller that passes `prefetch` itself keeps that choice.
 */
const LocalizedClientLink = ({
  children,
  href,
  transitionTypes = ["nav-forward"],
  prefetch,
  onMouseEnter,
  onTouchStart,
  onFocus,
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  onClick?: () => void
  passHref?: true
  /** view-transition direction; links go "forward" unless told otherwise (tabs use "nav-tab") */
  transitionTypes?: string[]
  /** leave unset for prefetch on intent (hover, touch, focus) */
  prefetch?: boolean | null
  onMouseEnter?: React.MouseEventHandler<HTMLAnchorElement>
  onTouchStart?: React.TouchEventHandler<HTMLAnchorElement>
  onFocus?: React.FocusEventHandler<HTMLAnchorElement>
  [x: string]: any
}) => {
  const { countryCode } = useParams()
  const [intent, setIntent] = useState(false)

  return (
    <Link
      href={publicPath(String(countryCode), href)}
      transitionTypes={transitionTypes}
      // null = Next's normal prefetch, which starts at once because a hovered or touched link is on screen
      prefetch={prefetch !== undefined ? prefetch : intent ? null : false}
      onMouseEnter={(e: React.MouseEvent<HTMLAnchorElement>) => {
        setIntent(true)
        onMouseEnter?.(e)
      }}
      onTouchStart={(e: React.TouchEvent<HTMLAnchorElement>) => {
        setIntent(true)
        onTouchStart?.(e)
      }}
      onFocus={(e: React.FocusEvent<HTMLAnchorElement>) => {
        setIntent(true)
        onFocus?.(e)
      }}
      {...props}
    >
      {children}
    </Link>
  )
}

export default LocalizedClientLink
