import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { setCost, setStock } from "./counter-stock"

export type QuickProductInput = {
  title: string
  price: number
  cost?: number | null
  quantity?: number | null
  barcode?: string | null
  category_id?: string | null
  image?: string | null
  expiry?: string | null
}

/** The sales channel and shipping profile every product the shop adds goes into (the first of each, made by the store setup). */
export async function storeDefaults(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: channels }, { data: profiles }] = await Promise.all([
    query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1, order: { created_at: "ASC" } } }),
    query.graph({ entity: "shipping_profile", fields: ["id"], pagination: { take: 1, order: { created_at: "ASC" } } }),
  ])
  if (!channels[0] || !profiles[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet. Run the store setup first.")
  return { channel: (channels[0] as any).id as string, profile: (profiles[0] as any).id as string }
}

/**
 * Adds a product from one short form: name, photo, category, selling price, cost price, quantity and barcode.
 * It fills in everything Medusa's own three-step form asks for (web address, a single default variant, the
 * sales channel, the shipping profile) so shop staff never see those words. The product is live at once.
 */
export async function addProduct(container: MedusaContainer, input: QuickProductInput) {
  const title = input.title.trim()
  const barcode = input.barcode?.trim() || null
  const products = container.resolve(Modules.PRODUCT)
  if (barcode) {
    const [taken] = await products.listProductVariants({ barcode }, { take: 1, select: ["id"] })
    if (taken) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Another product already uses this barcode")
  }
  const defaults = await storeDefaults(container)

  // the web address: the name in lower-case words, plus a short suffix so two products never clash
  const stamp = Date.now().toString(36)
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "product"
  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [{
        title,
        handle: `${slug}-${stamp}`,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: defaults.profile,
        sales_channels: [{ id: defaults.channel }],
        category_ids: input.category_id ? [input.category_id] : [],
        thumbnail: input.image || undefined,
        metadata: input.expiry ? { kc_expiry: input.expiry } : undefined,
        images: input.image ? [{ url: input.image }] : [],
        options: [{ title: "Pack", values: ["Default"] }],
        variants: [{
          title,
          sku: `kc-${stamp}`,
          barcode: barcode || undefined,
          options: { Pack: "Default" },
          // sold without a limit until a quantity is entered, the same as imported products
          manage_inventory: false,
          prices: [{ currency_code: "bdt", amount: input.price }],
        }],
      }] as any,
    },
  })
  const product = result[0] as any
  const variantId = product.variants[0].id as string
  if (input.cost != null) await setCost(container, variantId, input.cost)
  if (input.quantity != null) await setStock(container, variantId, input.quantity)
  return { product_id: product.id as string, variant_id: variantId, title }
}

/** What the "Edit product" panel starts from. */
export async function productForEdit(container: MedusaContainer, productId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "categories.id", "variants.id", "variants.barcode"], filters: { id: productId } })
  const p = data[0] as any
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  return { product_id: p.id as string, title: p.title as string, image: (p.thumbnail || null) as string | null, category_id: (p.categories?.[0]?.id || null) as string | null, barcode: (p.variants?.[0]?.barcode || null) as string | null }
}

export type QuickProductEdit = { title: string; category_id?: string | null; image?: string | null; barcode?: string | null }

/** Changes a product's name, photo, category or barcode from the short form. Prices, stock and expiry are edited in the Inventory row. */
export async function editProduct(container: MedusaContainer, productId: string, input: QuickProductEdit) {
  const before = await productForEdit(container, productId)
  const products = container.resolve(Modules.PRODUCT)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "variants.id", "variants.title"], filters: { id: productId } })
  const variants = ((data[0] as any)?.variants || []) as any[]
  const barcode = input.barcode?.trim() || null
  if (barcode && barcode !== before.barcode) {
    const [taken] = await products.listProductVariants({ barcode }, { take: 1, select: ["id"] })
    if (taken && !variants.some((v) => v.id === taken.id)) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Another product already uses this barcode")
  }
  const title = input.title.trim()
  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: productId },
      update: {
        title,
        // only when it changed: the product's other photos are kept
        ...(input.image !== undefined && (input.image || null) !== before.image ? { thumbnail: input.image || null, ...(input.image ? { images: [{ url: input.image }] } : {}) } : {}),
        ...(input.category_id !== undefined ? { category_ids: input.category_id ? [input.category_id] : [] } : {}),
      },
    } as any,
  })
  // a single-variant product's variant carries the product's name (the till and receipts print it)
  if (variants.length === 1) await products.updateProductVariants(variants[0].id, { ...(variants[0].title === before.title ? { title } : {}), barcode })
  return productForEdit(container, productId)
}
