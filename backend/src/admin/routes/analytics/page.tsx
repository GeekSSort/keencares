import { useEffect, useState, useRef } from "react"
import { Badge, Container, Text } from "@medusajs/ui"
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet"
import "leaflet/dist/leaflet.css"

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
    <Container className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Text size="large" weight="plus">Live Activity</Text>
        <div className="flex items-center gap-2">
          <Badge
            size="small"
            color={connected ? "green" : "red"}
            className="flex items-center gap-1"
          >
            {connected ? "● Live" : "○ Disconnected"}
          </Badge>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <Badge size="large" color="blue" className="flex flex-col items-start min-w-[140px]">
          <span className="text-xs text-ui-fg-muted">Live visitors</span>
          <span className="text-2xl font-bold">{visitorCount}</span>
        </Badge>
        <Badge size="large" color="orange" className="flex flex-col items-start min-w-[140px]">
          <span className="text-xs text-ui-fg-muted">Active carts</span>
          <span className="text-2xl font-bold">{cartCount}</span>
        </Badge>
        <Badge size="large" color="green" className="flex flex-col items-start min-w-[140px]">
          <span className="text-xs text-ui-fg-muted">Orders (24h)</span>
          <span className="text-2xl font-bold">{orderCount}</span>
        </Badge>
        <Badge size="large" color="purple" className="flex flex-col items-start min-w-[140px]">
          <span className="text-xs text-ui-fg-muted">Revenue (24h)</span>
          <span className="text-2xl font-bold">৳{revenue.toLocaleString()}</span>
        </Badge>
      </div>

      <div className="h-[420px] rounded-lg overflow-hidden border border-ui-border-base">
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

      <Container className="divide-y max-h-64 overflow-y-auto">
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