"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import React from "react"
import { publicPath } from "@lib/util/country-path"

/**
 * Use this component to create a Next.js `<Link />` that persists the current country code in the url,
 * without having to explicitly pass it as a prop.
 */
const LocalizedClientLink = ({
  children,
  href,
  transitionTypes = ["nav-forward"],
  ...props
}: {
  children?: React.ReactNode
  href: string
  className?: string
  onClick?: () => void
  passHref?: true
  /** view-transition direction; links go "forward" unless told otherwise (tabs use "nav-tab") */
  transitionTypes?: string[]
  [x: string]: any
}) => {
  const { countryCode } = useParams()

  return (
    <Link href={publicPath(String(countryCode), href)} transitionTypes={transitionTypes} {...props}>
      {children}
    </Link>
  )
}

export default LocalizedClientLink
