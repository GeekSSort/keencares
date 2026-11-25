"use client"

import { Plus } from "@medusajs/icons"
import { pillClass } from "@modules/common/components/pill"
import { useEffect, useState, useActionState } from "react"

import useToggleState from "@lib/hooks/use-toggle-state"
import AddressFields, { SaveButton } from "./address-fields"
import Modal from "@modules/common/components/modal"
import { HttpTypes } from "@medusajs/types"
import { addCustomerAddress } from "@lib/data/customer"
import { useT } from "@lib/i18n/client"

const AddAddress = ({
  region: _region,
  addresses,
}: {
  region: HttpTypes.StoreRegion
  addresses: HttpTypes.StoreCustomerAddress[]
}) => {
  const t = useT()
  const [successState, setSuccessState] = useState(false)
  const { state, open, close: closeModal } = useToggleState(false)

  const [formState, formAction] = useActionState(addCustomerAddress, {
    isDefaultShipping: addresses.length === 0,
    success: false,
    error: null,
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

  return (
    <>
      <button
        className="flex h-full min-h-[52px] w-full flex-row-reverse items-center justify-end gap-3 rounded-2xl bg-white px-4 py-3 text-[16px] text-blk-leaf active:bg-blk-paper small:min-h-[220px] small:flex-col small:items-stretch small:justify-between small:gap-0 small:rounded-rounded small:border small:border-ui-border-base small:bg-transparent small:p-5 small:text-inherit small:active:bg-transparent"
        onClick={open}
        data-testid="add-address-button"
      >
        <span className="text-base-semi">{t("New address", "নতুন ঠিকানা")}</span>
        <Plus />
      </button>

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>
          {t("Add address", "ঠিকানা যোগ করুন")}
        </Modal.Title>
        <form action={formAction}>
          <Modal.Body>
            <AddressFields />
          </Modal.Body>
          {formState.error && (
            <p role="alert" className="pt-3 text-[14px] font-semibold text-red-700" data-testid="address-error">
              {formState.error}
            </p>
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

export default AddAddress
