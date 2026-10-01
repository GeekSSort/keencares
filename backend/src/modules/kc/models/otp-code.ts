import { model } from "@medusajs/framework/utils"

const OtpCode = model.define("kc_otp_code", {
  id: model.id({ prefix: "otp" }).primaryKey(),
  phone: model.text().index(),
  code_hash: model.text(),
  expires_at: model.dateTime(),
  attempts: model.number().default(0),
  used_at: model.dateTime().nullable(),
})
export default OtpCode
