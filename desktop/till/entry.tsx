// The till inside the desktop app: the admin's own till page (unchanged), with the providers Medusa's admin
// would give it, and the app's strip on top (desktop-bar.tsx).
import React from "react"
import ReactDOM from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom"
import { Toaster, TooltipProvider } from "@medusajs/ui"
import CounterPage from "../../backend/src/admin/routes/counter/page"
import { DesktopBar } from "./desktop-bar"
import "./index.css"

// The till's few links (an order number under Today's sales) point at other admin pages. Medusa's admin gives
// them a router; here a router in memory catches the link and the back office opens on that page instead.
function OutLinks() {
  const where = useLocation()
  const go = useNavigate()
  React.useEffect(() => {
    if (where.pathname === "/") return
    ;(window as any).kcDesktop?.backOffice?.(`/app${where.pathname}`)
    go("/", { replace: true })
  }, [where.pathname, go])
  return null
}

const queries = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

ReactDOM.createRoot(document.getElementById("medusa")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queries}>
      <MemoryRouter>
      <OutLinks />
      <TooltipProvider>
        <div className="flex min-h-screen flex-col bg-ui-bg-subtle">
          <DesktopBar />
          <main className="flex-1 p-3">
            <CounterPage />
          </main>
        </div>
        <Toaster />
      </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  </React.StrictMode>
)
