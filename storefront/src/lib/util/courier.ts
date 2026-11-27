// the names mirror backend/src/lib/courier-settings.ts
const NAMES: Record<string, string> = { steadfast: "Steadfast", pathao: "Pathao", carrybee: "CarryBee" }

/** A courier's name as the shopper reads it; one typed by staff ("RedX") stays as typed, none gets `fallback`. */
export const courierName = (name: string | null | undefined, fallback = "Courier") => (name && name !== "manual" ? NAMES[name] ?? name : fallback)
