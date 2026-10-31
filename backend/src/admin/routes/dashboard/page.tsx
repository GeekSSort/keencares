import { ChartBar } from "@medusajs/icons"
import { Container, Skeleton } from "@medusajs/ui"
import { useState } from "react"
import { LoadError } from "../../components/kc"
import { useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useQuery } from "@tanstack/react-query"
import { Data } from "./types"
import { VIEWS } from "./chart"
import { useMedia } from "./hooks"
import { BentoDashboard } from "./bento"
import { PhoneDashboard } from "./phone"
import { ListDashboard } from "./list"

const DashboardPage = () => {
  const tt = useT()
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("chart")
  const wide = useMedia("(min-width: 1280px)") // the bento layout; narrower windows and phones keep the list layout
  const phone = useMedia("(max-width: 767px)") // the phone layout (PhoneDashboard)
  const { data: d, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-dashboard"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/dashboard"), refetchInterval: 60_000 })

  if (isError) return <Container className="p-0"><LoadError what={tt("the dashboard", "ড্যাশবোর্ড")} onRetry={() => refetch()} /></Container>
  if (isLoading || !d) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={tt("Loading dashboard", "ড্যাশবোর্ড লোড হচ্ছে")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-lg" />)}</div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    )
  }

  const thisMonth = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 7)
  if (wide) return <BentoDashboard d={d} thisMonth={thisMonth} />
  if (phone) return <PhoneDashboard d={d} thisMonth={thisMonth} />
  return <ListDashboard d={d} thisMonth={thisMonth} view={view} setView={setView} />
}

export const config = defineRouteConfig({ label: "Dashboard", icon: ChartBar })
export default DashboardPage
