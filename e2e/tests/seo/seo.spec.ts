import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"
import { canonicals, isNoindex, jsonLdTypes, pageTitle } from "../../utils/seo"

/** Reads server-rendered HTML directly: this is what a crawler sees, before any JavaScript runs. */
test.describe("SEO and crawlability", () => {
  const html = async (request: any, path: string) => (await request.get(`${ENV.storefront}${path}`)).text()

  test("robots.txt is plain text and either blocks staging or points at the sitemap", async ({ request }) => {
    const res = await request.get(`${ENV.storefront}/robots.txt`)
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toContain("text/plain")
    const body = await res.text()
    // NEXT_PUBLIC_ALLOW_INDEXING off -> "Disallow: /" only; on -> private paths + sitemap
    expect(/Disallow: \/\s*$/m.test(body) || /Sitemap: .+\/sitemap\.xml/.test(body)).toBeTruthy()
  })

  test("sitemap.xml is XML and lists product URLs", async ({ request, product }) => {
    const res = await request.get(`${ENV.storefront}/sitemap.xml`)
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toContain("xml")
    expect(await res.text()).toContain(`/products/${product.handle}`)
  })

  test("product page has one canonical, Product schema, one BreadcrumbList and a single brand suffix", async ({ request, product }) => {
    const page = await html(request, `/${ENV.country}/products/${product.handle}`)
    expect(canonicals(page)).toHaveLength(1)
    expect(canonicals(page)[0]).toContain(`/${ENV.country}/products/${product.handle}`)
    expect(jsonLdTypes(page)).toContain("Product")
    expect(jsonLdTypes(page).filter((t) => t === "BreadcrumbList")).toHaveLength(1)
    expect(pageTitle(page).match(/KeenCares/g)).toHaveLength(1)
  })

  test("category page has one BreadcrumbList and a category canonical", async ({ request }) => {
    const page = await html(request, `/${ENV.country}/categories/supplements`)
    expect(jsonLdTypes(page).filter((t) => t === "BreadcrumbList")).toHaveLength(1)
    expect(canonicals(page)[0]).toMatch(new RegExp(`/${ENV.country}/categories/supplements$`))
  })

  test("home page has Organization and WebSite schema", async ({ request }) => {
    expect(jsonLdTypes(await html(request, `/${ENV.country}`))).toEqual(expect.arrayContaining(["Organization", "WebSite"]))
  })

  for (const path of ["cart", "account", "track"]) {
    test(`/${path} is noindex`, async ({ request }) => {
      expect(isNoindex(await html(request, `/${ENV.country}/${path}`))).toBe(true)
    })
  }

  test("unknown product returns 404, not 500", async ({ request }) => {
    const res = await request.get(`${ENV.storefront}/${ENV.country}/products/this-product-does-not-exist`)
    expect(res.status()).toBe(404)
  })

  test("security headers are set", async ({ request }) => {
    const h = (await request.get(`${ENV.storefront}/${ENV.country}`)).headers()
    expect(h["x-content-type-options"]).toBe("nosniff")
    expect(h["x-frame-options"]).toBe("SAMEORIGIN")
    expect(h["x-powered-by"]).toBeUndefined()
  })
})
