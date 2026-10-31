import { useEffect, useState, useRef } from "react"
import { Container, Text } from "@medusajs/ui"
import { CheckCircle, CurrencyDollar, Globe, ShoppingCart, Users } from "@medusajs/icons"
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import { Hero, StatCard } from "../../components/visual"

interface LiveEvent {
  id: string
  type: string
  city?: string
  country_code?: string
  lat: number
  lng: number
  value?: number
  product_title?: string
  created_at: string
}

const TYPE_LABEL: Record<string, string> = {
  page_view: "Page view",
  product_view: "Product view",
  add_to_cart: "Add to cart",
  checkout_start: "Checkout started",
  order_complete: "Order placed",
}

const TYPE_COLOR: Record<string, string> = {
  page_view: "#3B82F6",
  product_view: "#8B5CF6",
  add_to_cart: "#D4F53C",
  checkout_start: "#F59E0B",
  order_complete: "#009245",
}

const TYPE_ICON: Record<string, string> = {
  page_view: "👁",
  product_view: "🔍",
  add_to_cart: "🛒",
  checkout_start: "💳",
  order_complete: "✅",
}

function getBackendUrl(): string {
  // In the admin UI, the backend is at the same origin
  if (typeof window !== "undefined") {
    return window.location.origin
  }
  return process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
}

export const ActivityMapRoute = () => {
  const [events, setEvents] = useState<LiveEvent[]>([])
  const [visitorCount, setVisitorCount] = useState(0)
  const [cartCount, setCartCount] = useState(0)
  const [orderCount, setOrderCount] = useState(0)
  const [revenue, setRevenue] = useState(0)
  const [connected, setConnected] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    const backendUrl = getBackendUrl()
    const es = new EventSource(`${backendUrl}/store/analytics`, {
      withCredentials: true,
    })
    eventSourceRef.current = es

    es.onopen = () => setConnected(true)
    es.onerror = () => setConnected(false)

    es.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as LiveEvent
        setEvents((prev) => [event, ...prev.slice(0, 99)])

        if (event.type === "page_view") setVisitorCount((c) => c + 1)
        if (event.type === "add_to_cart") setCartCount((c) => c + 1)
        if (event.type === "order_complete") {
          setOrderCount((c) => c + 1)
          if (event.value) setRevenue((r) => r + event.value!)
        }
      } catch {
        // ignore parse errors
      }
    }

    return () => {
      es.close()
      setConnected(false)
    }
  }, [])

  const recentEvents = events.slice(0, 30)

  return (
    <Container className="flex flex-col gap-4 p-0 pb-6">
      <Hero icon={<Globe />} title="Live Activity">
        {/* fixed colours: the pill sits on the green banner in both themes */}
        <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-xs font-semibold" style={{ color: connected ? "#00873F" : "#D92D20" }}>
          {connected ? "● Live" : "○ Disconnected"}
        </span>
      </Hero>

      <div className="grid grid-cols-2 gap-3 px-6 max-md:px-4 md:grid-cols-4">
        <StatCard tone="blue" icon={<Users />} label="Live visitors" value={visitorCount} />
        <StatCard tone="orange" icon={<ShoppingCart />} label="Active carts" value={cartCount} />
        <StatCard tone="green" icon={<CheckCircle />} label="Orders (24h)" value={orderCount} />
        <StatCard tone="purple" icon={<CurrencyDollar />} label="Revenue (24h)" value={`৳${revenue.toLocaleString()}`} />
      </div>

      {/* what each marker colour on the map means: the same colours the markers use */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 max-md:px-4">
        {Object.keys(TYPE_LABEL).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TYPE_COLOR[k] }} /><Text size="xsmall" className="text-ui-fg-subtle">{TYPE_LABEL[k]}</Text></span>
        ))}
      </div>

      <div className="mx-6 h-[420px] overflow-hidden rounded-2xl border border-ui-border-base shadow-elevation-card-rest max-md:mx-4 max-md:h-[320px]">
        <MapContainer
          center={[23.685, 90.3563]}
          zoom={6}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
          />
          {events
            .filter((e) => e.lat && e.lng)
            .slice(0, 50)
            .map((e) => (
              <CircleMarker
                key={e.id}
                center={[e.lat, e.lng]}
                radius={
                  e.type === "order_complete"
                    ? 12
                    : e.type === "add_to_cart" || e.type === "checkout_start"
                    ? 8
                    : 6
                }
                color={TYPE_COLOR[e.type] || "#6B7280"}
                fillOpacity={0.7}
                stroke={false}
              >
                <Popup>
                  <div className="p-2 min-w-[180px]">
                    <Text size="small" weight="plus">
                      {TYPE_ICON[e.type]} {TYPE_LABEL[e.type] || e.type}
                    </Text>
                    {e.city && (
                      <Text size="xsmall" className="text-ui-fg-muted mt-1">
                        {e.city}{e.country_code && `, ${e.country_code.toUpperCase()}`}
                      </Text>
                    )}
                    {e.product_title && (
                      <Text size="xsmall" className="mt-1 truncate">{e.product_title}</Text>
                    )}
                    {e.value && (
                      <Text size="xsmall" weight="plus" className="mt-1 text-green-600 font-mono">
                        ৳{e.value.toLocaleString()}
                      </Text>
                    )}
                    <Text size="xsmall" className="text-ui-fg-muted mt-1">
                      {new Date(e.created_at).toLocaleTimeString()}
                    </Text>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
        </MapContainer>
      </div>

      <Container className="mx-6 max-h-64 divide-y overflow-y-auto rounded-2xl max-md:mx-4">
        {recentEvents.length === 0 ? (
          <Text size="small" className="text-ui-fg-muted p-4 text-center">
            Waiting for live events…
          </Text>
        ) : (
          recentEvents.map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-3 p-3 hover:bg-ui-bg-subtle transition-colors"
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: TYPE_COLOR[e.type] || "#6B7280" }}
              />
              <Text size="xsmall" className="font-mono text-ui-fg-muted w-16">
                {new Date(e.created_at).toLocaleTimeString()}
              </Text>
              <Text size="small" weight="plus">
                {TYPE_ICON[e.type]} {TYPE_LABEL[e.type] || e.type}
              </Text>
              {e.city && (
                <Text size="small" className="text-ui-fg-muted flex-1 truncate">
                  {e.city}{e.country_code && `, ${e.country_code.toUpperCase()}`}
                </Text>
              )}
              {e.product_title && (
                <Text size="xsmall" className="text-ui-fg-muted truncate max-w-[200px]">
                  {e.product_title}
                </Text>
              )}
              {e.value && (
                <Text size="small" weight="plus" className="text-green-600 font-mono ml-auto">
                  ৳{e.value.toLocaleString()}
                </Text>
              )}
            </div>
          ))
        )}
      </Container>
    </Container>
  )
}

export default ActivityMapRoute