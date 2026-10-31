
export type Sum = { total: number; orders: number }
export type Day = { date: string; online: number; counter: number; orders: number }
export type Profit = { sales: number; cost: number; profit: number; margin: number; units: number; unknown_units: number; unknown_sales: number }
export type Earned = { title: string; thumbnail: string | null; units: number; sales: number; cost: number; profit: number }
export type Shelf = { product_id: string; title: string; thumbnail: string | null; stocked: number; value: number | null; expiry: string | null; sold: number; days?: number; counted: boolean; pieces?: number | null }
export type TaxPeriod = { month: string; orders: number; sales: number; collected: number; paid: number; to_pay: number; credit: number }
export type Data = {
  tax: { settings: { on: boolean; name: string; rate: number; included: boolean }; this_month: TaxPeriod; last_month: TaxPeriod }
  attention: {
    expired: Shelf[]; expiring: Shelf[]; out: Shelf[]; not_selling: Shelf[]
    expired_count: number; expiring_count: number; out_count: number; not_selling_count: number; with_expiry: number; products: number
  }
  today_split: { online: number; counter: number; refunds: number }
  money: { drawer: number; cod_due: { total: number; orders: number }; supplier_due: number; customer_due?: { total: number; customers: number }; expenses_month: number; stock_value: number; stock_units: number }
  lost: { orders: number; all: number }
  kpis: {
    net_today: number; net_month: number; orders_today: { all: number; counter: number }
    rates: { placed: number; confirmed: number; refused: number; delivered: number; returned: number; cancelled: number; confirmation_rate: number | null; delivery_rate: number | null; cancellation_rate: number | null }
  }
  setup: { products: number; without_cost: number }
  profit: { today: Profit; week: Profit; month: Profit; expenses: number; written_off?: number; net: number; costed: number; best: Earned[]; losing: Earned[] }
  today: Sum; yesterday: Sum; week: Sum; month: Sum; month_counter: Sum; days: Day[]
  waiting: { to_confirm: number; to_ship: number; in_transit: number }
  support: { open: number; overdue: number }; reviews_pending: number
  top_products: { title: string; thumbnail: string | null; units: number; value: number }[]
  stock: { counted: number; out: number; low: { product_id: string; title: string; thumbnail: string | null; available: number }[] }
}

export type Row = { label: string; value: string; note?: string; to?: string; alert?: boolean }
