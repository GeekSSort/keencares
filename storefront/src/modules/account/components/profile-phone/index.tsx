"use client"

import React, { useEffect, useActionState } from "react";

import Input from "@modules/common/components/input"

import AccountInfo from "../account-info"
import { HttpTypes } from "@medusajs/types"
import { updateCustomer } from "@lib/data/customer"
import { normalizeBdPhone } from "@lib/util/bd-districts"
import { useT } from "@lib/i18n/client"

type MyInformationProps = {
  customer: HttpTypes.StoreCustomer
}

const ProfileEmail: React.FC<MyInformationProps> = ({ customer }) => {
  const t = useT()
  const [successState, setSuccessState] = React.useState(false)

  const updateCustomerPhone = async (
    _currentState: Record<string, unknown>,
    formData: FormData
  ): Promise<{ success: boolean; error: string | null }> => {
    const phone = normalizeBdPhone(formData.get("phone") as string)
    if (!phone) return { success: false, error: t("Enter an 11-digit mobile number, e.g. 01712345678.", "11 সংখ্যার মোবাইল নম্বর দিন, যেমন 01712345678।") }

    try {
      await updateCustomer({ phone })
      return { success: true, error: null }
    } catch {
      return { success: false, error: t("Couldn't save your number. Please try again.", "নম্বরটি সেভ হয়নি। আবার চেষ্টা করুন।") }
    }
  }

  const [state, formAction] = useActionState(updateCustomerPhone, { error: null, success: false })

  const clearState = () => {
    setSuccessState(false)
  }

  useEffect(() => {
    setSuccessState(state.success)
  }, [state])

  return (
    <form action={formAction} className="w-full">
      <AccountInfo
        label={t("Phone", "মোবাইল নম্বর")}
        currentInfo={customer.phone || t("Not added yet", "এখনো দেওয়া হয়নি")}
        isSuccess={successState}
        isError={!!state.error}
        errorMessage={state.error || undefined}
        clearState={clearState}
        data-testid="account-phone-editor"
      >
        <div className="grid grid-cols-1 gap-y-2">
          <Input
            label={t("Phone", "মোবাইল নম্বর")}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            defaultValue={customer.phone ?? ""}
            data-testid="phone-input"
          />
        </div>
      </AccountInfo>
    </form>
  )
}

export default ProfileEmail
