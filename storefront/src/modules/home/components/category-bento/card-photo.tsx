"use client"

import Image from "next/image"
import { useState } from "react"

/**
 * One product photo on a category card. A photo whose address no longer works (the old Shopify host drops files) is hidden
 * instead of leaving a broken-image box. Shop photos are square with a wide white margin around the product, so the picture is drawn
 * 1.3 times its box from the bottom edge: the product, not its margin, fills the card (the margin is white and blends away). See `CategoryCard` for why nothing here may create a stacking context.
 */
/** `three`: one of three photos on the card, drawn narrower so the three fit side by side */
export default function CardPhoto({ src, three = false }: { src: string; three?: boolean }) {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <span className={`relative block h-full shrink-0 ${three ? "w-[34%]" : "w-[44%]"}`} style={{ background: "transparent" }}>
      <Image src={src} alt="" fill sizes="240px" onError={() => setBroken(true)} className="origin-bottom scale-[1.3] object-contain object-bottom mix-blend-multiply brightness-[1.04]" />
    </span>
  )
}
