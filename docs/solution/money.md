# Money

The shop's books are kept by the system as each sale, purchase and expense happens. Nobody adds up a spreadsheet at the end of the month.

## The dashboard

The dashboard is the page the owner opens first. It is laid out in the order an owner asks questions.

![The dashboard](../screenshots/admin/dashboard.png)

- **Today**: sales, split between website and counter; profit; the cash that should be in the drawer; refunds given.
- **Look at these first**: products that have expired, that expire within 90 days, that are out of stock, or that have not sold in 30 days.
- **Money**: cash on delivery not yet received, what the shop owes suppliers, what customers owe the shop, this month's expenses, and what the stock on the shelf is worth.
- **Last 30 days**: the best sellers and the net profit, beside a chart of the last 14 days of sales.

Every figure is a link to the page where that thing is dealt with.

## Profit

Profit on a sale is what the product sold for minus what it cost the shop. The cost is noted on the sale at the moment it happens, so changing a cost price later does not rewrite old profit. Net profit then takes off the running costs and the write-offs.

## Expenses

Rent, salaries, advertising and other running costs are entered in Expenses: tap what it was for, type the amount, press Enter. A regular cost can be repeated with one button.

![Expenses](../screenshots/admin/expenses.png)

## VAT

The owner sets the tax once: its name, its rate, and whether shelf prices already include it. A product can have its own rate or be exempt. Every sale then works out its own tax, and the dashboard shows what is owed for the month: tax collected on sales minus tax paid on purchases.

![Tax settings](../screenshots/admin/tax.png)

## Cash

Cash in the drawer is tracked from one closing to the next, as described under [The counter](./counter). Money owed by customers who bought on credit is listed by customer.

## The monthly report

One button downloads the month as a spreadsheet file: sales, cost, profit, expenses, tax, credit collected and refunds, with sales day by day, using the same sums as the dashboard. It is ready to hand to an accountant.

## Exact to the paisa

Amounts are kept exactly, including the paisa a percentage discount can leave. Only the cash drawer is rounded to whole taka, because that is how cash works.

## How it fits with the rest

Nothing here is typed in for its own sake. Sales come from the [website](./orders) and the [counter](./counter), costs from [purchases](./stock), and losses from write-offs. The books are a view of what the shop already did.
