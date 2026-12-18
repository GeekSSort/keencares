import { Checkbox, Label } from "@medusajs/ui"
import { T } from "../lib/lang.js"

/** "This money came out of the till": Close the day then expects that much less in the drawer. */
export const DrawerTick = ({ id, checked, onChange }: { id: string; checked: boolean; onChange: (on: boolean) => void }) => (
  <div className="flex min-h-9 items-center gap-2">
    <Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} />
    <Label htmlFor={id} size="small"><T en="Paid in cash from the till drawer" bn="ড্রয়ারের নগদ থেকে দিলাম" /></Label>
  </div>
)
