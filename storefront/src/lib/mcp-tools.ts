import { listProducts, listProductsWithSort } from "@lib/data/products"
import { DEFAULT_COUNTRY } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { getProductPrice } from "@lib/util/get-product-price"
import { isSoldOut } from "@modules/products/components/product-preview"
import { HttpTypes } from "@medusajs/types"

/** The shop's read-only tools for agents, shared by the MCP server (app/mcp) and the in-page WebMCP tools. */
export const TOOLS = [
  {
    name: "search_products",
    description: "Search the KeenCares catalogue (original healthcare, supplements, beauty and baby care in Bangladesh). Returns title, price in BDT, stock and page address.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "What to look for, e.g. 'magnesium glycinate' or 'sunscreen'" },
        limit: { type: "integer", minimum: 1, maximum: 10, description: "How many results (default 5)" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_product",
    description: "Get one KeenCares product by its handle (the last part of its page address): description, price, stock and variants.",
    inputSchema: {
      type: "object",
      properties: { handle: { type: "string", description: "Product handle, e.g. natures-bounty-melatonin-5mg-rapid-release-softgel" } },
      required: ["handle"],
    },
  },
] as const

const card = (p: HttpTypes.StoreProduct) => ({
  title: p.title,
  handle: p.handle,
  url: `${getBaseURL()}/products/${p.handle}`,
  price: getProductPrice({ product: p }).cheapestPrice?.calculated_price ?? null,
  in_stock: !isSoldOut(p),
  brand: p.collection?.title ?? null,
})

const plain = (s?: string | null) => (s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1500)

export async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  if (name === "search_products") {
    const q = String(args.query ?? "").trim().slice(0, 100)
    if (!q) throw new Error("query is required")
    const limit = Math.min(10, Math.max(1, Number(args.limit) || 5))
    const { response } = await listProductsWithSort({ countryCode: DEFAULT_COUNTRY, page: 1, queryParams: { q, limit } as any })
    return { count: response.count, products: response.products.map(card) }
  }
  if (name === "get_product") {
    const handle = String(args.handle ?? "").trim().slice(0, 200)
    if (!handle) throw new Error("handle is required")
    const { response } = await listProducts({ countryCode: DEFAULT_COUNTRY, queryParams: { handle, limit: 1 } as any })
    const p = response.products[0]
    if (!p) throw new Error("no product with that handle")
    return {
      ...card(p),
      description: plain(p.description),
      variants: (p.variants ?? []).map((v: any) => ({ title: v.title, sku: v.sku, price: getProductPrice({ product: p, variantId: v.id }).variantPrice?.calculated_price ?? null })),
    }
  }
  throw new Error(`unknown tool: ${name}`)
}
