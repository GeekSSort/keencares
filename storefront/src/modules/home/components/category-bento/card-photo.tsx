"use client"

import Image from "next/image"
import { useState } from "react"

/**
 * One product photo on a category card. A photo whose address no longer works (the old Shopify host drops files) is hidden
 * instead of leaving a broken-image box. See `CategoryCard` for why nothing here may create a stacking context.
 */
export default function CardPhoto({ src }: { src: string }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <span className="relative block h-full w-[40%] shrink-0" style={{ background: "transparent" }}>
      <Image src={src} alt="" fill sizes="240px" onError={() => setBroken(true)} className="object-contain object-bottom mix-blend-multiply brightness-[1.04]" />
    </span>
  )
}
