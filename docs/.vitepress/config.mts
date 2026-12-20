import { defineConfig } from "vitepress"
import { withMermaid } from "vitepress-plugin-mermaid"
import { sections } from "./readme"

const readme = Object.fromEntries(sections().map((s) => [s.slug, { text: s.title, link: `/guide/${s.slug}` }]))
const pick = (...slugs: string[]) => slugs.map((s) => readme[s])

// withMermaid draws the README's ```mermaid blocks; VitePress alone shows them as code.
export default withMermaid(defineConfig({
  title: "KeenCares",
  description: "The complete system behind the KeenCares shop: website, counter, stock, books, customers and apps",
  srcExclude: ["audit/**"],
  ignoreDeadLinks: "localhostLinks",
  // The docs write things like `key` {a, b}; markdown-it-attrs would read the braces as HTML attributes.
  markdown: { attrs: { disable: true } },
  // Pre-bundle mermaid whole: some of its dependencies are CommonJS and leave the dev site blank otherwise.
  vite: { optimizeDeps: { include: ["mermaid"] } },
  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/icon.svg" }]],
  themeConfig: {
    // The logo carries the name, so the text title is off. Copies of the storefront's logo files, in docs/public.
    logo: { light: "/logo.svg", dark: "/logo-dark.svg", alt: "KeenCares" },
    siteTitle: false,
    nav: [
      { text: "Start here", link: "/start" },
      { text: "Contents", link: "/solution/" },
      { text: "Case study", link: "/case-study" },
      { text: "Screenshots", link: "/screenshots" },
      { text: "Set up and run", link: "/guide/run-locally" },
      { text: "Developers", link: "/guide/architecture" },
      // a static page from docs/public/api (built by docs/mobile-api/build.py), so it opens as its own page
      { text: "API reference", link: "/api/index.html", target: "_blank" },
    ],
    sidebar: [
      { text: "Start here", link: "/start" },
      { text: "Contents", link: "/solution/" },
      {
        text: "What the shop does",
        items: [
          { text: "The website", link: "/solution/website" },
          { text: "Orders, payment and delivery", link: "/solution/orders" },
          { text: "The counter", link: "/solution/counter" },
          { text: "Stock and purchases", link: "/solution/stock" },
          { text: "Money", link: "/solution/money" },
          { text: "Customers", link: "/solution/customers" },
          { text: "Marketing", link: "/solution/marketing" },
          { text: "Ads and analytics", link: "/solution/ads-and-analytics" },
          { text: "The apps", link: "/solution/apps" },
          { text: "Staff and control", link: "/solution/staff" },
          { text: "What is left", link: "/solution/whats-left" },
        ],
      },
      { text: "Case study", link: "/case-study" },
      { text: "Screenshots", link: "/screenshots" },
      { text: "API reference (apps)", link: "/api/index.html", target: "_blank" },
      {
        text: "Set up and run",
        items: pick("run-locally", "settings", "integrations", "contabo", "operations", "backups", "customising", "troubleshooting"),
      },
      {
        text: "Developers",
        collapsed: true,
        items: [
          ...pick("architecture", "folders", "developers", "versions"),
          { text: "Conventions", link: "/dev/conventions" },
          { text: "End-to-end tests", link: "/dev/testing" },
          { text: "Mock gateways", link: "/dev/mock-gateways" },
          { text: "Desktop app", link: "/dev/desktop" },
          { text: "Upgrading Medusa", link: "/UPGRADING" },
        ],
      },
    ],
    outline: { level: [2, 3], label: "On this page" },
    search: { provider: "local" },
  },
}))
