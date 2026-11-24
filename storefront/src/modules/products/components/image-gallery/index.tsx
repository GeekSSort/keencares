"use client"

import { HttpTypes } from "@medusajs/types"
import Image from "next/image"
import { useState } from "react"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
  tint?: string
}

const ImageGallery = ({ images, tint = "#E3F4E8" }: ImageGalleryProps) => {
  const [active, setActive] = useState(0)
  const current = images[active]

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square w-full max-small:max-h-[min(100vw,60dvh)] overflow-hidden rounded-[32px] border-2 border-blk-ink" style={{ background: tint }}>
        {current?.url && (
          <Image
            src={current.url}
            priority
            alt={`Product image ${active + 1}`}
            fill
            sizes="(max-width: 1024px) 100vw, 640px"
            key={current?.id}
            className="object-contain p-8 small:p-14 mix-blend-multiply motion-safe:animate-kc-pop"
          />
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                onClick={() => setActive(i)}
                aria-label={`Show image ${i + 1}`}
                aria-pressed={i === active}
                className={`relative h-20 w-20 overflow-hidden rounded-2xl border-2 transition-transform ${
                  i === active ? "border-blk-ink -rotate-3" : "border-transparent"
                }`}
                style={{ background: tint }}
              >
                {img.url && (
                  <Image src={img.url} alt="" fill sizes="80px" className="object-contain p-2 mix-blend-multiply" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ImageGallery
