import { model } from "@medusajs/framework/utils"

// A till computer running the KeenCares desktop app. A staff login registers it once; the app then keeps
// its own secret (only its hash is stored here) and swaps it for a short-lived staff token whenever it needs
// one (lib/devices.ts). Switching a computer off (`revoked_at`) stops it at its next token, within two hours.
const Device = model.define("kc_device", {
  id: model.id({ prefix: "dev" }).primaryKey(),
  name: model.text(),
  user_id: model.text(),
  auth_identity_id: model.text(),
  secret_hash: model.text(),
  app_version: model.text().nullable(),
  last_seen_at: model.dateTime().nullable(),
  revoked_at: model.dateTime().nullable(),
})
export default Device
