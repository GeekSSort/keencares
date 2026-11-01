import Image from "next/image"

/**
 * A blog cover that always shows the whole picture. The covers come in every shape (square product shots, wide banners,
 * tall posters with text near the edge), so a fixed frame with object-cover cut them. Here the picture is contained, and a
 * soft blurred copy of itself fills the rest of the frame so there are no empty bars. `className` must position it (`absolute inset-0`, or `relative` with a size): the pictures fill it.
 */
export default function CoverImage({ src, sizes, eager = false, className = "" }: { src: string; sizes: string; eager?: boolean; className?: string }) {
  return (
    <div className={`overflow-hidden bg-blk-paper ${className}`}>
      <Image src={src} alt="" aria-hidden fill sizes="64px" className="scale-125 object-cover opacity-60 blur-2xl" />
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        loading={eager ? "eager" : undefined}
        fetchPriority={eager ? "high" : undefined}
        className="object-contain transition-transform duration-500 group-hover:scale-[1.03]"
      />
    </div>
  )
}
