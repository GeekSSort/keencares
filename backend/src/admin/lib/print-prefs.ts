import { printUrl } from "./kc"
import { fitQuery, readPrefs, type PrintPrefs } from "./print-fit"

export * from "./print-fit"

/** A sale's receipt, fitted to this computer's printer. */
export const receiptUrl = (orderId: string, auto = true, p: PrintPrefs = readPrefs()) => printUrl("receipt", [orderId], auto) + fitQuery(p)
/** The made-up receipt with a ruler, to check how this printer prints. */
export const testReceiptUrl = (p: PrintPrefs, auto = true) => `${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/print?doc=receipt&test=1${auto ? "&auto=1" : ""}${fitQuery(p)}`
