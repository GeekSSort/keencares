"use client"

import { clx } from "@medusajs/ui"
import React, { createContext, useContext, useId } from "react"
import { useT } from "@lib/i18n/client"

import { ModalProvider, useModal } from "@lib/context/modal-context"
import NativeDialog from "@modules/common/components/native-dialog"
import X from "@modules/common/icons/x"

type ModalProps = {
  isOpen: boolean
  close: () => void
  size?: "small" | "medium" | "large"
  children: React.ReactNode
  'data-testid'?: string
}

// the heading's id, so the dialog is named by its title
const TitleId = createContext<string | undefined>(undefined)

/** A centred modal on the native `<dialog>` (see `NativeDialog`). Use `Modal.Title`, `Modal.Body` and `Modal.Footer` inside it. */
const Modal = ({
  isOpen,
  close,
  size = "medium",
  children,
  'data-testid': dataTestId
}: ModalProps) => {
  const titleId = useId()
  if (!isOpen) return null

  return (
    <NativeDialog
      onClose={close}
      aria-labelledby={titleId}
      data-testid={dataTestId}
      className={clx(
        "mx-auto my-auto h-fit max-h-[85svh] w-[calc(100%-2rem)] flex-col justify-start overflow-y-auto rounded-[28px] border-2 border-blk-ink bg-white p-5 text-left text-blk-ink shadow-[4px_4px_0_rgb(var(--kc-shadow))] backdrop:backdrop-blur-sm open:flex motion-safe:animate-kc-pop",
        {
          "max-w-md": size === "small",
          "max-w-xl": size === "medium",
          "max-w-3xl": size === "large",
        }
      )}
    >
      <TitleId.Provider value={titleId}>
        <ModalProvider close={close}>{children}</ModalProvider>
      </TitleId.Provider>
    </NativeDialog>
  )
}

const Title: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { close } = useModal()
  const id = useContext(TitleId)
  const t = useT()

  return (
    <h2 id={id} className="mb-3 flex items-center justify-between">
      <span className="text-[20px] font-black">{children}</span>
      <button type="button" onClick={close} aria-label={t("Close", "বন্ধ করুন")} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-blk-paper" data-testid="close-modal-button">
        <X size={20} />
      </button>
    </h2>
  )
}

const Description: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <p className="flex text-small-regular text-ui-fg-base items-center justify-center pt-2 pb-4 h-full">
      {children}
    </p>
  )
}

const Body: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div className="flex justify-center">{children}</div> // the form inside sets its own width
}

const Footer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <div className="flex items-center justify-end gap-x-4">{children}</div>
}

Modal.Title = Title
Modal.Description = Description
Modal.Body = Body
Modal.Footer = Footer

export default Modal
