"use client"

import React, { useEffect, useState, useActionState } from "react"
import { pillClass } from "@modules/common/components/pill"
import { PencilSquare as Edit, Trash } from "@medusajs/icons"
import { clx } from "@medusajs/ui"

import useToggleState from "@lib/hooks/use-toggle-state"
import AddressFields, { SaveButton } from "./address-fields"
import Modal from "@modules/common/components/modal"
import Spinner from "@modules/common/icons/spinner"
import { HttpTypes } from "@medusajs/types"
import {
  deleteCustomerAddress,
  updateCustomerAddress,
} from "@lib/data/customer"
import { useT } from "@lib/i18n/client"

const act = "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-bold text-blk-ink transition-colors active:opacity-70 disabled:opacity-60"

type EditAddressProps = {
  region: HttpTypes.StoreRegion
  address: HttpTypes.StoreCustomerAddress
  isActive?: boolean
}

const EditAddress: React.FC<EditAddressProps> = ({
  region: _region,
  address,
  isActive = false,
}) => {
  const t = useT()
  const [removing, setRemoving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [successState, setSuccessState] = useState(false)
  const { state, open, close: closeModal } = useToggleState(false)

  const [formState, formAction] = useActionState(updateCustomerAddress, {
    success: false,
    error: null,
    addressId: address.id,
  })

  const close = () => {
    setSuccessState(false)
    closeModal()
  }

  useEffect(() => {
    if (successState) {
      close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [successState])

  useEffect(() => {
    if (formState.success) {
      setSuccessState(true)
    }
  }, [formState])

  const removeAddress = async () => {
    setRemoving(true)
    await deleteCustomerAddress(address.id)
    setRemoving(false)
  }

  return (
    <>
      <div
        className={clx(
          "rounded-2xl bg-white p-4 gap-4 h-full w-full flex flex-col justify-between transition-colors small:gap-0 small:gap-4 small:rounded-[28px] small:border-2 small:border-blk-ink small:p-5 small:min-h-[220px]",
          {
            "small:shadow-[4px_4px_0_rgb(var(--kc-shadow))]": isActive,
          }
        )}
        data-testid="address-container"
      >
        <div className="flex flex-col text-left text-[16px]">
          <p className="font-bold" data-testid="address-name">{address.first_name} {address.last_name}</p>
          {address.phone && <p className="tabular-nums text-blk-ink/80" data-testid="address-phone">{address.phone}</p>}
          <p className="mt-2 break-words" data-testid="address-address">
            {address.address_1}
            {address.address_2 && `, ${address.address_2}`}
          </p>
          <p data-testid="address-postal-city">{[address.city, address.province && address.province !== address.city ? address.province : null].filter(Boolean).join(", ")}</p>
        </div>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Remove this address?", "ঠিকানাটি মুছবেন?")}>
            <span className="mr-auto text-[14px] font-bold">{t("Remove this address?", "ঠিকানাটি মুছবেন?")}</span>
            <button className={`${act} bg-red-100 text-red-800 kc-light`} onClick={removeAddress} disabled={removing} data-testid="address-delete-confirm">
              {removing ? <Spinner /> : t("Yes, remove", "হ্যাঁ, মুছুন")}
            </button>
            <button className={`${act} bg-blk-paper`} onClick={() => setConfirming(false)} autoFocus>{t("Keep", "থাক")}</button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button className={`${act} bg-blk-paper`} onClick={open} data-testid="address-edit-button">
              <Edit />
              {t("Edit", "পরিবর্তন করুন")}
            </button>
            <button className={`${act} bg-blk-paper`} onClick={() => setConfirming(true)} data-testid="address-delete-button">
              <Trash />
              {t("Remove", "মুছুন")}
            </button>
          </div>
        )}
      </div>

      <Modal isOpen={state} close={close} data-testid="edit-address-modal">
        <Modal.Title>
          {t("Edit address", "ঠিকানা পরিবর্তন")}
        </Modal.Title>
        <form action={formAction}>
          <input type="hidden" name="addressId" value={address.id} />
          <Modal.Body>
            <AddressFields address={address} />
          </Modal.Body>
          {formState.error && (
            <p role="alert" className="pt-3 text-[14px] font-semibold text-red-700">{formState.error}</p>
          )}
          <Modal.Footer>
            <div className="mt-5 flex gap-3">
              <button type="reset" onClick={close} className={pillClass({ variant: "white", size: "btn-sm", className: "text-blk-ink" })} data-testid="cancel-button">{t("Cancel", "বাতিল")}</button>
              <SaveButton />
            </div>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default EditAddress
