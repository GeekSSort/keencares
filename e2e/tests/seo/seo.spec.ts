import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"
import { canonicals, isNoindex, jsonLdTypes, metaContent, pageTitle } from "../../utils/seo"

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

  test("agent discovery: Link header on the home page, api-catalog and ai-catalog answer", async ({ request }) => {
    const home = await request.get(`${ENV.storefront}/`)
    expect(home.headers()["link"]).toContain('rel="api-catalog"')
    const cat = await request.get(`${ENV.storefront}/.well-known/api-catalog`)
    expect(cat.status()).toBe(200)
    expect(cat.headers()["content-type"]).toContain("application/linkset+json")
    expect(Array.isArray((await cat.json()).linkset)).toBe(true)
    const ard = await request.get(`${ENV.storefront}/.well-known/ai-catalog.json`)
    expect(ard.status()).toBe(200)
    expect((await ard.json()).entries.length).toBeGreaterThan(0)
  })

  test("sitemap.xml is XML and lists product URLs", async ({ request, product }) => {
    const res = await request.get(`${ENV.storefront}/sitemap.xml`)
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toContain("xml")
    expect(await res.text()).toContain(`/products/${product.handle}`)
  })

  test("the shop has no country code in its addresses: /bd redirects to the plain address", async ({ request }) => {
    const old = await request.get(`${ENV.storefront}/${ENV.country}/store?q=soap`, { maxRedirects: 0 })
    expect(old.status()).toBe(308)
    expect(old.headers().location).toMatch(/\/store\?q=soap$/)
    expect(old.headers().location).not.toContain(`/${ENV.country}/`)
    const plain = await request.get(`${ENV.storefront}/store`)
    expect(plain.status()).toBe(200)
    // nothing on the page links to the prefixed address
    expect(await plain.text()).not.toMatch(new RegExp(`href="/${ENV.country}(/|")`))
  })

  test("product page has one canonical, Product schema, one BreadcrumbList and a single brand suffix", async ({ request, product }) => {
    const page = await html(request, `/products/${product.handle}`)
    expect(canonicals(page)).toHaveLength(1)
    expect(canonicals(page)[0]).toContain(`/products/${product.handle}`)
    expect(jsonLdTypes(page)).toContain("Product")
    expect(jsonLdTypes(page).filter((t) => t === "BreadcrumbList")).toHaveLength(1)
    expect(pageTitle(page).match(/KeenCares/g)).toHaveLength(1)
  })

  test("category page has one BreadcrumbList and a category canonical", async ({ request }) => {
    const page = await html(request, `/categories/supplements`)
    expect(jsonLdTypes(page).filter((t) => t === "BreadcrumbList")).toHaveLength(1)
    expect(canonicals(page)[0]).toMatch(/\/categories\/supplements$/)
  })

  test("a shared link carries the shop name and a picture of its own, on home, product and category pages", async ({ request, product }) => {
    for (const path of ["/", `/products/${product.handle}`, "/categories/supplements"]) {
      const page = await html(request, path)
      expect(metaContent(page, "og:site_name"), `${path} og:site_name`).toBe("KeenCares")
      const image = metaContent(page, "og:image")
      expect(image, `${path} og:image`).toBeTruthy()
      // the starter template's "Next.js Starter Template" picture must never come back
      expect(image).not.toMatch(/medusa|starter/i)
    }
    // the shared picture is 1200x630 (the 1.91:1 shape Facebook, WhatsApp and LinkedIn show whole)
    const home = await html(request, "/")
    expect(metaContent(home, "og:image:width")).toBe("1200")
    expect(metaContent(home, "og:image:height")).toBe("630")
    const picture = await request.get(`${ENV.storefront}/opengraph-image.jpg`)
    expect(picture.status()).toBe(200)
    expect(picture.headers()["content-type"]).toContain("image/jpeg")
    expect((await picture.body()).length).toBeLessThan(300 * 1024) // WhatsApp ignores pictures over about 300 KB
  })

  test("home page has Organization and WebSite schema", async ({ request }) => {
    expect(jsonLdTypes(await html(request, `/`))).toEqual(expect.arrayContaining(["Organization", "WebSite"]))
  })

  for (const path of ["cart", "account", "track"]) {
    test(`/${path} is noindex`, async ({ request }) => {
      expect(isNoindex(await html(request, `/${path}`))).toBe(true)
    })
  }

  test("unknown product returns 404, not 500", async ({ request }) => {
    const res = await request.get(`${ENV.storefront}/products/this-product-does-not-exist`)
    expect(res.status()).toBe(404)
  })

  test("security headers are set", async ({ request }) => {
    const h = (await request.get(`${ENV.storefront}/`)).headers()
    expect(h["x-content-type-options"]).toBe("nosniff")
    expect(h["x-frame-options"]).toBe("SAMEORIGIN")
    expect(h["x-powered-by"]).toBeUndefined()
  })
})
