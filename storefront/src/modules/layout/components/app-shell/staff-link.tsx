"use client"

import { useEffect, useState } from "react"
import { SITE } from "@lib/site"
import { useT } from "@lib/i18n/client"

/**
 * "Staff login" for the owner and cashiers, only inside the KeenCares phone app (its web view ends the user agent in
 * "KeenCaresApp"), where it opens the admin in the same window. A website visitor never sees it.
 */
export default function StaffLink() {
  const tr = useT()
  const [inApp, setInApp] = useState(false)
  useEffect(() => setInApp(/KeenCaresApp/.test(navigator.userAgent)), [])
  if (!inApp) return null
  return (
    <a href={SITE.adminUrl} className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline small:min-h-7">{tr("Staff login", "স্টাফ লগইন")}</a>
  )
}
