"use client"

import { useFormStatus } from "react-dom"
import { DIVISIONS, INSIDE_DHAKA, normalizeBdPhone } from "@lib/util/bd-districts"
import { HttpTypes } from "@medusajs/types"

const field =
  "h-12 w-full rounded-2xl border-2 border-blk-ink/60 bg-white px-4 text-[16px] text-blk-ink placeholder:text-blk-ink/70 focus:border-blk-ink"
const label = "mb-1 block text-[14px] font-bold text-blk-ink"

/** Address form shaped for Bangladesh: name, mobile, address, district. The division and country are filled in by the server action. */
export default function AddressFields({ address }: { address?: HttpTypes.StoreCustomerAddress }) {
  return (
    <div className="grid w-full gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="addr-first">First name</label>
          <input id="addr-first" name="first_name" required autoComplete="given-name" defaultValue={address?.first_name || ""} className={field} data-testid="first-name-input" />
        </div>
        <div>
          <label className={label} htmlFor="addr-last">Last name</label>
          <input id="addr-last" name="last_name" required autoComplete="family-name" defaultValue={address?.last_name || ""} className={field} data-testid="last-name-input" />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="addr-phone">Mobile number</label>
        <input id="addr-phone" name="phone" required type="tel" inputMode="tel" autoComplete="tel" placeholder="01712345678" defaultValue={address?.phone || ""} className={field} data-testid="phone-input"
          // checked in the browser first: a failed server action would reset every field in the form
          onChange={(e) => e.currentTarget.setCustomValidity(normalizeBdPhone(e.currentTarget.value) ? "" : "Enter an 11-digit mobile number, e.g. 01712345678.")}
        />
      </div>
      <div>
        <label className={label} htmlFor="addr-line">Address</label>
        <input id="addr-line" name="address_1" required autoComplete="street-address" placeholder="House, road, area" defaultValue={address?.address_1 || ""} className={field} data-testid="address-1-input" />
      </div>
      <div>
        <label className={label} htmlFor="addr-district">District</label>
        <select id="addr-district" name="city" required defaultValue={address?.city || ""} className={field} data-testid="city-input">
          <option value="" disabled>Choose a district</option>
          <option value={INSIDE_DHAKA}>Dhaka City (inside Dhaka)</option>
          {DIVISIONS.map((d) => (
            <optgroup key={d.division} label={d.division}>
              {d.districts.map((x) => <option key={x} value={x}>{x}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
    </div>
  )
}

export function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-green px-6 text-[16px] font-bold text-white disabled:opacity-60" data-testid="save-button">
      {pending ? "Saving…" : "Save address"}
    </button>
  )
}
