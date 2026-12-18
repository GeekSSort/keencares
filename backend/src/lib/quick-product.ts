import { bumpCatalogVersion } from "./catalog-cache"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow, deleteProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { setCost, setStock } from "./counter-stock"
import { detailsOf, editedContent, productContent, type Details } from "./product-content"
import { setOnWebsite } from "./website"

/** Set on a product that was kept off the website only because it had no photo; adding one shows it. */
export const NO_PHOTO_FLAG = "kc_hidden_no_photo"

export type QuickProductInput = {
  title: string
  price: number
  cost?: number | null
  quantity?: number | null
  barcode?: string | null
  category_id?: string | null
  image?: string | null
  /** more photos; the first is the main one (it wins over `image`) */
  images?: string[] | null
  /** the brand: Medusa's "collection" */
  collection_id?: string | null
  /** the old price, shown crossed out when it is higher than the selling price */
  mrp?: number | null
  /** pasted text: organised into the product page's sections (see product-content.ts) */
  description?: string | null
  details?: Details | null
  expiry?: string | null
  /** keep it off the website until it has a photo */
  hide_without_photo?: boolean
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
 * Adds a product from one short form: name, photo, category, selling price, cost price, quantity and barcode, and, when
 * given, more photos, the brand, an old price and a description (organised into the page's sections).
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
  const photos = (input.images?.length ? input.images : input.image ? [input.image] : []).filter(Boolean)
  const unseen = !!input.hide_without_photo && !photos.length
  const content = productContent({ price: input.price, mrp: input.mrp, description: input.description, details: input.details, expiry: input.expiry })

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
        ...(input.collection_id ? { collection_id: input.collection_id } : {}),
        thumbnail: photos[0] || undefined,
        description: content.description,
        metadata: unseen ? { ...content.metadata, [NO_PHOTO_FLAG]: true } : content.metadata,
        images: photos.map((url) => ({ url })),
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
  try {
    if (input.cost != null) await setCost(container, variantId, input.cost)
    if (input.quantity != null) await setStock(container, variantId, input.quantity)
    if (unseen) await setOnWebsite(container, product.id, false)
  } catch (e) {
    // the product is already live and sells without a limit until it is counted: if its cost or count could not be saved, do not leave it
    // behind (staff were told "failed", pressed Save again and made a second copy, with the first one still selling)
    await deleteProductsWorkflow(container).run({ input: { ids: [product.id] } }).catch(() => undefined)
    throw e
  }
  await bumpCatalogVersion("addProduct")
  return { product_id: product.id as string, variant_id: variantId, title, handle: product.handle as string, organised: content.organised, hidden_no_photo: unseen }
}

/** What the "Edit product" panel starts from. */
export async function productForEdit(container: MedusaContainer, productId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "description", "metadata", "collection_id", "images.url", "images.rank", "categories.id", "variants.id", "variants.barcode"], filters: { id: productId } })
  const p = data[0] as any
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  const photos = ((p.images || []) as any[]).sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0)).map((i) => i.url as string)
  // the main photo is the thumbnail: put it first, and list it even when it is not among the gallery pictures
  const images = p.thumbnail ? [p.thumbnail as string, ...photos.filter((u) => u !== p.thumbnail)] : photos
  return {
    product_id: p.id as string, title: p.title as string, image: (p.thumbnail || null) as string | null, images,
    category_id: (p.categories?.[0]?.id || null) as string | null, collection_id: (p.collection_id || null) as string | null,
    barcode: (p.variants?.[0]?.barcode || null) as string | null,
    description: (p.description || "") as string, mrp: Number(p.metadata?.kc_mrp) || null, details: detailsOf(p.metadata),
  }
}

export type QuickProductEdit = {
  title: string; category_id?: string | null; image?: string | null; barcode?: string | null
  /** the whole list of photos, the first is the main one; when given it replaces the product's pictures */
  images?: string[] | null
  collection_id?: string | null
  mrp?: number | null
  description?: string | null
  details?: Details | null
}

/** Once someone shows or hides the product themselves, a photo added later must not change their choice. */
export async function clearNoPhotoFlag(container: MedusaContainer, productId: string) {
  // Medusa merges metadata, and deletes a key set to an empty string
  await updateProductsWorkflow(container).run({ input: { selector: { id: productId }, update: { metadata: { [NO_PHOTO_FLAG]: "" } } } as any })
}

/**
 * Changes a product's name, photos, category, brand, barcode, old price and text (description and the page's sections) from the form.
 * Prices, stock and expiry are edited in the Inventory row.
 */
export async function editProduct(container: MedusaContainer, productId: string, input: QuickProductEdit) {
  const before = await productForEdit(container, productId)
  const products = container.resolve(Modules.PRODUCT)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "metadata", "variants.id", "variants.title"], filters: { id: productId } })
  const variants = (((data[0] as any)?.variants) || []) as any[]
  const barcode = input.barcode?.trim() || null
  if (barcode && barcode !== before.barcode) {
    const [taken] = await products.listProductVariants({ barcode }, { take: 1, select: ["id"] })
    if (taken && !variants.some((v) => v.id === taken.id)) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Another product already uses this barcode")
  }
  const title = input.title.trim()
  const text = input.description !== undefined || input.details !== undefined || input.mrp !== undefined
    ? editedContent((data[0] as any)?.metadata, { mrp: input.mrp === undefined ? before.mrp : input.mrp, description: input.description === undefined ? before.description : input.description, details: input.details || before.details })
    : null
  const photos = input.images ? input.images.filter(Boolean) : null
  // kept off the website only for want of a photo, and now it has one
  const show = !!(data[0] as any)?.metadata?.[NO_PHOTO_FLAG] && !!(photos?.length || input.image)
  await updateProductsWorkflow(container).run({
    input: {
      selector: { id: productId },
      update: {
        title,
        ...(photos ? { thumbnail: photos[0] || null, images: photos.map((url) => ({ url })) }
          // only when it changed: the product's other photos are kept
          : input.image !== undefined && (input.image || null) !== before.image ? { thumbnail: input.image || null, ...(input.image ? { images: [{ url: input.image }] } : {}) } : {}),
        ...(input.category_id !== undefined ? { category_ids: input.category_id ? [input.category_id] : [] } : {}),
        ...(input.collection_id !== undefined ? { collection_id: input.collection_id || null } : {}),
        ...(text ? { description: text.description || null, metadata: text.metadata } : {}),
      },
    } as any,
  })
  // a single-variant product's variant carries the product's name (the till and receipts print it)
  if (variants.length === 1) await products.updateProductVariants(variants[0].id, { ...(variants[0].title === before.title ? { title } : {}), barcode })
  if (show) {
    await setOnWebsite(container, productId, true)
    await clearNoPhotoFlag(container, productId)
  }
  await bumpCatalogVersion("editProduct")
  return productForEdit(container, productId)
}
