// Honest big numbers, all read from the live catalogue or the delivery settings.
export default function Stats({ products, brands }: { products: number; brands: number }) {
  const items = [
    { value: products.toLocaleString("en-IN"), label: "original products", bg: "bg-blk-lime", fg: "text-blk-ink" },
    { value: brands.toString(), label: "trusted brands", bg: "bg-blk-rose", fg: "text-blk-ink" },
    { value: "৳70", label: "delivery inside Dhaka", bg: "bg-blk-cobalt", fg: "text-white" },
    { value: "COD", label: "cash on delivery, all over Bangladesh", bg: "bg-blk-sun", fg: "text-blk-ink" },
  ]
  return (
    <section className="bg-white py-16 small:py-24">
      <ul className="content-container grid grid-cols-2 small:grid-cols-4 gap-3 small:gap-4">
        {items.map((it, i) => (
          <li
            key={it.label}
            className={`${it.bg} ${it.fg} rounded-[28px] border-2 border-blk-ink p-5 small:p-7 ${i % 2 ? "small:translate-y-6" : ""}`}
          >
            <p className="kc-shout text-[64px] small:text-[96px]">{it.value}</p>
            <p className="mt-2 text-[15px] small:text-[17px] font-semibold">{it.label}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
