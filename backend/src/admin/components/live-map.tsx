import { Text } from "@medusajs/ui"
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet"
import "leaflet/dist/leaflet.css"

export interface LiveMapEvent {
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

/**
 * The live-activity map. It lives in its own file so that the map library (about 150 KB) is a separate download, loaded with
 * `lazy(() => import("../components/live-map"))` only when a screen that shows a map is opened, instead of with the whole admin.
 */
const LiveMap = ({ events, colors, labels, icons }: { events: LiveMapEvent[]; colors: Record<string, string>; labels: Record<string, string>; icons: Record<string, string> }) => (
  <MapContainer center={[23.685, 90.3563]} zoom={6} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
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
          radius={e.type === "order_complete" ? 12 : e.type === "add_to_cart" || e.type === "checkout_start" ? 8 : 6}
          color={colors[e.type] || "#6B7280"}
          fillOpacity={0.7}
          stroke={false}
        >
          <Popup>
            <div className="p-2 min-w-[180px]">
              <Text size="small" weight="plus">
                {icons[e.type]} {labels[e.type] || e.type}
              </Text>
              {e.city && (
                <Text size="xsmall" className="text-ui-fg-muted mt-1">
                  {e.city}{e.country_code && `, ${e.country_code.toUpperCase()}`}
                </Text>
              )}
              {e.product_title && <Text size="xsmall" className="mt-1 truncate">{e.product_title}</Text>}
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
)

export default LiveMap
