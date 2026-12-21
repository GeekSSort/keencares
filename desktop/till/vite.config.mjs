// Builds the till that ships inside the desktop app (kc://app/) from the admin's OWN till code
// (backend/src/admin/routes/counter/**): nothing is copied, so the website's till and the app's are the same code.
// Only the admin's route config (@medusajs/admin-sdk) is swapped for a stand-in, and the admin's theme
// (keencares.css, the logo) is put into the page the way medusa-config.ts does it for the admin.
// Run: npm run build:till (in desktop/). It uses the backend's installed packages (till/node_modules is a link).
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { resolve } from "node:path"

const here = fileURLToPath(new URL(".", import.meta.url))
const theme = resolve(here, "../../backend/src/admin/theme")

const adminTheme = {
  name: "kc-admin-theme",
  transformIndexHtml(html) {
    const css = readFileSync(`${theme}/keencares.css`, "utf8")
    const logo = "data:image/svg+xml;base64," + readFileSync(`${theme}/logo.svg`).toString("base64")
    const icon = "data:image/png;base64," + readFileSync(`${theme}/favicon-64.png`).toString("base64")
    return html
      .replace("</head>", `<link rel="icon" href="${icon}" /><style id="kc-theme">${css}</style><script>window.__KC_LOGO__=${JSON.stringify(logo)};</script></head>`)
  },
}

export default defineConfig({
  root: here,
  base: "/",
  css: { postcss: { plugins: [] } },
  resolve: {
    dedupe: ["react", "react-dom", "react-router-dom", "react-router", "@tanstack/react-query", "@medusajs/ui"],
    alias: [{ find: "@medusajs/admin-sdk", replacement: resolve(here, "shims/admin-sdk.ts") }],
  },
  define: { "import.meta.env.VITE_BACKEND_URL": JSON.stringify("") },
  plugins: [adminTheme, tailwindcss(), react()],
  preview: { port: 5181, proxy: { "/admin": "http://localhost:9000", "/static": "http://localhost:9000", "/auth": "http://localhost:9000" } },
  build: { outDir: resolve(here, "../dist-till"), emptyOutDir: true, target: "baseline-widely-available", chunkSizeWarningLimit: 1500 },
})
