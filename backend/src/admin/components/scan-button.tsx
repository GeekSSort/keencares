import { Button, toast } from "@medusajs/ui"
import { useState } from "react"
import { cameraScan, hasCamera } from "../lib/scanner"
import { T } from "../lib/lang"

/** "Scan" with the phone's camera. Shows only inside the KeenCares phone app; the code goes to `onCode` like a scanner's. */
export function ScanButton({ onCode, className = "" }: { onCode: (code: string) => void; className?: string }) {
  const [busy, setBusy] = useState(false)
  if (!hasCamera()) return null
  return (
    <Button type="button" variant="secondary" isLoading={busy} className={className}
      onClick={() => { setBusy(true); cameraScan().then((c) => c && onCode(c), (e) => toast.error(e.message)).finally(() => setBusy(false)) }}>
      <T en="Scan" bn="স্ক্যান" />
    </Button>
  )
}
