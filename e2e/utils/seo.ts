/** Small parsers for server-rendered HTML (the SEO specs read pages without a browser). */
export const jsonLdTypes = (html: string): string[] =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((m) => {
    const d = JSON.parse(m[1])
    // "@type" may itself be a list (["Organization", "Store"]), which is valid JSON-LD; one script may also hold a "@graph" of several things
    return (Array.isArray(d) ? d : [d]).flatMap((x) => (x["@graph"] ? (x["@graph"] as any[]).flatMap((g) => g["@type"]) : x["@type"]))
  })

export const canonicals = (html: string): string[] => [...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map((m) => m[1])

export const pageTitle = (html: string): string => html.match(/<title>(.*?)<\/title>/)?.[1] ?? ""

export const isNoindex = (html: string): boolean => /name="robots" content="noindex/.test(html)

/** The content of one <meta property="..."> or <meta name="...">. */
export const metaContent = (html: string, key: string): string | undefined =>
  [...html.matchAll(/<meta ([^>]*)>/g)]
    .map((m) => m[1])
    .find((a) => a.includes(`property="${key}"`) || a.includes(`name="${key}"`))
    ?.match(/content="([^"]*)"/)?.[1]
