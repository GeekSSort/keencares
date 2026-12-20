import { Input, Label, Text } from "@medusajs/ui"
import { T, useT } from "../../lib/lang"
import { taka } from "../../lib/kc"
import { type CustomerInfo } from "./types"
import { digitsOnly } from "../../lib/digits.js"

type Props = {
  phone: string; setPhone: (v: string) => void; name: string; setName: (v: string) => void
  phoneOk: boolean; customer: { data?: CustomerInfo; isLoading: boolean }; onCredit?: boolean; promoUsed?: boolean
  /** the sale's customer card already shows what is owed and the points: leave those two lines out */
  brief?: boolean
}

/**
 * Who the customer is: mobile number and name, both optional (the number is needed for credit).
 * A number that already has an account fills the name in by itself; the cashier can still change it.
 * Used on the sale (before payment) and on the payment step: the same two boxes, the same state.
 */
export function CustomerFields({ phone, setPhone, name, setName, phoneOk, customer, onCredit, promoUsed, brief }: Props) {
  const tt = useT()
  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <div className="space-y-1">
          <Label htmlFor="c-phone" size="small">{onCredit ? <T en="Mobile (needed for credit)" bn="মোবাইল (বাকির জন্য লাগবে)" /> : <T en="Mobile number" bn="মোবাইল নম্বর" />}</Label>
          <Input id="c-phone" inputMode="numeric" autoComplete="off" maxLength={11} placeholder="01XXXXXXXXX" className="tabular-nums"
            value={phone} onChange={(e) => setPhone(digitsOnly(e.target.value))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="c-name" size="small"><T en="Name" bn="নাম" /></Label>
          <Input id="c-name" autoComplete="off" maxLength={80} placeholder={tt("Customer's name", "ক্রেতার নাম")} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <Text size="xsmall" className={`tabular-nums ${phone && !phoneOk ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
        {!phone ? tt("Both are optional. The number is the customer's ID; it is printed on the receipt with the name.", "দুটোই চাইলে। নম্বরটাই ক্রেতার আইডি; নামসহ রসিদে ছাপা হবে।")
          : !phoneOk ? tt("A mobile number has 11 digits and starts with 01.", "মোবাইল নম্বর 11 সংখ্যার, শুরু হয় 01 দিয়ে।")
          : customer.isLoading ? tt("Looking up this number", "নম্বরটি খোঁজা হচ্ছে")
          : customer.data?.orders ? tt(`Returning customer · ${customer.data.orders} earlier order${customer.data.orders === 1 ? "" : "s"}`, `পুরনো ক্রেতা · আগে ${customer.data.orders}টি অর্ডার`)
          : customer.data?.name ? tt("Has an account · first order", "অ্যাকাউন্ট আছে · প্রথম অর্ডার")
          : tt("New customer. This sale will be saved under this number.", "নতুন ক্রেতা। এই বিক্রি এই নম্বরে সেভ হবে।")}
      </Text>
      {!brief && phoneOk && !!customer.data?.due && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-tag-orange-text"><T en="Already owes" bn="আগের বাকি" /> {taka(customer.data.due)}</Text>}
      {!brief && phoneOk && !!customer.data?.loyalty?.points && !promoUsed && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-subtle"><T en="Loyalty points" bn="লয়ালটি পয়েন্ট" /> {customer.data.loyalty.points}{customer.data.loyalty.value ? ` ≈ ৳${customer.data.loyalty.value}` : ""}{!customer.data.loyalty.value ? tt(` (a voucher starts at ${customer.data.loyalty.min_redeem} points)`, ` (${customer.data.loyalty.min_redeem} পয়েন্টে ভাউচার)`) : ""}</Text>}
    </div>
  )
}
