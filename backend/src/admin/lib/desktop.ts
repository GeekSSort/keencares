/**
 * What the KeenCares desktop app adds to the admin page (desktop/preload.js). In a browser tab none of it exists, and each helper says so
 * instead of failing. The till uses it for the cash drawer and the printer's state.
 */
export type PrinterState = { state: "ready" | "busy" | "attention" | "offline" | "none" | "unknown"; text: string; name: string }
type Bridge = { isDesktop: true; openDrawer?: () => Promise<{ ok?: boolean; error?: string }>; printerStatus?: () => Promise<PrinterState> }

export const desktop = (): Bridge | null => ((window as any).kcDesktop as Bridge) || null
/** The desktop app is new enough to open a drawer and read the printer (older builds only say they are the desktop app). */
export const hasDrawer = () => typeof desktop()?.openDrawer === "function"

/** Sends the drawer's pulse through the receipt printer. Never throws: a drawer that does not open must not stop a sale. */
export async function openDrawer(): Promise<string | null> {
  const d = desktop()
  if (!d?.openDrawer) return "The cash drawer needs the KeenCares desktop app."
  try { const r = await d.openDrawer(); return r?.ok ? null : r?.error || "The drawer did not open." } catch (e: any) { return e?.message || "The drawer did not open." }
}

export async function printerStatus(): Promise<PrinterState | null> {
  const d = desktop()
  if (!d?.printerStatus) return null
  try { return await d.printerStatus() } catch { return { state: "unknown", text: "The printer's state could not be read.", name: "" } }
}
