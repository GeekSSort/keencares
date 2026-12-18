import type { ChangeEvent } from "react"
import { cleanNumber } from "./digits.js"

/**
 * Props for a box that takes a number. `type="number"` silently throws away Bangla digits (the box stays empty and nothing says why),
 * which is how most staff type, so a number box is a text box with the number keypad that turns ০-৯ into 0-9 as they are typed.
 * Spread it where `onChange` would be: `<Input {...numberBox((e) => set(e.target.value))} />`.
 */
export function numberBox(onChange: (e: ChangeEvent<HTMLInputElement>) => void, opts: { decimal?: boolean; signed?: boolean } = {}) {
  return {
    type: "text" as const,
    // phone number pads have no minus sign
    inputMode: opts.signed ? ("text" as const) : opts.decimal ? ("decimal" as const) : ("numeric" as const),
    autoComplete: "off",
    "data-kc-num": "",
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const box = e.target
      const next = cleanNumber(box.value, opts)
      if (next !== box.value) {
        const at = Math.max(0, (box.selectionStart ?? next.length) - (box.value.length - next.length))
        box.value = next
        box.setSelectionRange(at, at)
      }
      onChange(e)
    },
  }
}
