import { defineConfig } from "vitepress"
import { sections } from "./readme"

export default defineConfig({
  title: "KeenCares",
  description: "How the KeenCares shop is built, run and deployed",
  srcExclude: ["audit/**"],
  ignoreDeadLinks: "localhostLinks",
  // The docs write things like `key` {a, b}; markdown-it-attrs would read the braces as HTML attributes.
  markdown: { attrs: { disable: true } },
  themeConfig: {
    nav: [
      { text: "Guide", link: "/guide/what" },
      { text: "Screenshots", link: "/screenshots" },
      { text: "Developers", link: "/dev/conventions" },
    ],
    sidebar: [
      {
        text: "Guide",
        items: sections().map((s) => ({ text: s.title, link: `/guide/${s.slug}` })),
      },
      { text: "Screenshots", link: "/screenshots" },
      {
        text: "Developers",
        items: [
          { text: "Conventions", link: "/dev/conventions" },
          { text: "End-to-end tests", link: "/dev/testing" },
          { text: "Mock gateways", link: "/dev/mock-gateways" },
          { text: "Desktop app", link: "/dev/desktop" },
          { text: "Upgrading Medusa", link: "/UPGRADING" },
        ],
      },
    ],
    outline: [2, 3],
    search: { provider: "local" },
  },
})
