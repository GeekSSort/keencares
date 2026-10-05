# The counter

The counter is the till for customers who walk into the shop. It is a page in the admin called Counter sale, built to be used all day with a barcode scanner and a keyboard.

![Counter sale](../screenshots/admin/counter-sale.png)

## Making a sale

1. **Scan** the product, or type part of its name.
2. **Take payment**: cash, bKash, card, or on credit.
3. **Print** the receipt. The next customer can start at once.

A sale can be split, for example part cash and part bKash. A sale can be put on hold while the customer goes back for something, and picked up again.

## Discounts

A discount is typed as an amount in taka, with buttons for 5% and 10%. The owner sets how much a cashier may give. The limit is enforced by the system, so it cannot be skipped from the till.

## Credit

A regular customer can buy now and pay later. The sale is saved against their mobile number, and the Dues list shows who owes what. When they pay, the oldest sale is cleared first and the cash goes into the drawer count.

## Returns

Every receipt has the sale number printed as a barcode. Scan it and the return screen opens with that sale. The products go back on the shelf and the refund is recorded, so stock and money stay right.

## Closing the day

At closing, the till says how much cash should be in the drawer: what was left yesterday, plus cash sales and collected dues, minus cash refunds. Staff count the drawer and type the amount, and any difference is recorded. The owner can get an SMS with the day's figures.

## When the internet goes down

On the counter PC the till runs inside the [desktop app](./apps). If the connection drops, the app keeps selling from a copy of the product list, saves every sale on the computer, and sends them to the server when the connection returns. No sale is lost and none is counted twice.

![The offline till](../screenshots/desktop/offline-till.png)

## Made for the keyboard

Staff rarely need the mouse. Enter moves to the next step, the function keys pick the payment method, and every button shows its key.

## How it fits with the rest

A counter sale is the same kind of order as a website order. It uses the same prices and discount codes, takes from the same [stock](./stock), and lands in the same [books](./money). A customer who gives a number at the till is the same customer on the website and in the [reminders](./customers).
