import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import React from "react"
import { useT } from "@lib/i18n/client"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string | undefined
  updateOption: (title: string, value: string) => void
  title: string
  disabled: boolean
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  current,
  updateOption,
  title,
  "data-testid": dataTestId,
  disabled,
}) => {
  const t = useT()
  const filteredOptions = (option.values ?? []).map((v) => v.value)

  return (
    <>
      {/* phones: iOS-style pill selector that scrolls sideways when there are many values */}
      <div className="small:hidden">
        <p className="mb-2 text-[14px] text-blk-ink/70">
          {title}
          {current ? (
            <span className="font-semibold text-blk-ink"> · {current}</span>
          ) : null}
        </p>
        <div
          className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar xsmall:-mx-6 xsmall:px-6"
          role="radiogroup"
          aria-label={title}
        >
          {filteredOptions.map((v) => {
            const on = v === current
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => updateOption(option.id, v)}
                disabled={disabled}
                className={`h-10 shrink-0 rounded-full px-4 text-[16px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] disabled:opacity-50 ${
                  on ? "bg-blk-ink text-white" : "bg-blk-paper text-blk-ink"
                }`}
              >
                {v}
              </button>
            )
          })}
        </div>
      </div>
      <div className="hidden flex-col gap-y-3 small:flex">
        <span className="text-sm">{t(`Select ${title}`, `${title} বেছে নিন`)}</span>
        <div
          className="flex flex-wrap justify-between gap-2"
          data-testid={dataTestId}
        >
          {filteredOptions.map((v) => {
            return (
              <button
                onClick={() => updateOption(option.id, v)}
                key={v}
                className={clx(
                  "border-ui-border-base bg-ui-bg-subtle border text-small-regular h-10 rounded-rounded p-2 flex-1 ",
                  {
                    "border-ui-border-interactive": v === current,
                    "hover:shadow-elevation-card-rest transition-shadow ease-in-out duration-150":
                      v !== current,
                  }
                )}
                disabled={disabled}
                data-testid="option-button"
              >
                {v}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

export default OptionSelect
