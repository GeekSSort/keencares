"use client"

import React from "react"

import { HttpTypes } from "@medusajs/types"
import { useT } from "@lib/i18n/client"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

/**
 * The mobile number is the account's identity: sign-in is by number, and loyalty points are kept against it.
 * It is set when the account is made and changed only by signing in with an SMS code on the new number, so it is
 * shown here read-only. The server refuses a phone change on /store/customers/me (see lib/customer-guard.ts).
 */
const ProfilePhone: React.FC<MyInformationProps> = ({ customer }) => {
  const t = useT()
  return (
    <div className="w-full" data-testid="account-phone-display">
      <span className="uppercase text-ui-fg-base text-small-regular">{t("Phone", "মোবাইল নম্বর")}</span>
      <div className="mt-1 flex items-center justify-between">
        <p className="text-ui-fg-subtle" data-testid="customer-phone">{customer.phone || t("Not added yet", "এখনো দেওয়া হয়নি")}</p>
      </div>
      <p className="mt-1 text-ui-fg-muted text-small-regular">
        {t("This is the number you sign in with. To change it, sign in with an SMS code on the new number.", "এই নম্বর দিয়েই আপনি সাইন ইন করেন। বদলাতে চাইলে নতুন নম্বরে SMS কোড দিয়ে সাইন ইন করুন।")}
      </p>
    </div>
  )
}

export default ProfilePhone
