# Stock and purchases

This part answers four questions: what is on the shelf, what did it cost, what is about to expire, and what needs buying.

## Inventory

Inventory is one screen for every product. Each row has three boxes: how many are on the shelf, what one costs the shop, and what it sells for. Type a number, press Enter, and the cursor moves down to the next product.

![Inventory](../screenshots/admin/inventory.png)

Each product shows where it stands: in stock, low (five or fewer), out of stock, or not counted yet. The list can be narrowed to products missing a cost price, a barcode or an expiry date, which is how gaps get filled.

## Adding a product

A new product starts with its barcode. Scan it, give it a name, a price and a photo, and it is on sale on the website and at the counter. A product with no barcode on the pack is given one by the shop, and labels can be printed for it.

## Purchases

When a delivery arrives, staff record it by answering three questions: who it came from, what arrived, and how much was paid.

![Purchases](../screenshots/admin/purchases.png)

Saving a purchase does the bookkeeping:

- The quantities are **added to the shelf count**.
- The **cost price is updated** to the average of what was already there and what just arrived.
- Anything unpaid is **added to what the shop owes** that supplier. Paying a supplier later clears their oldest bills first.

## Expiry dates

Each delivery can carry its own expiry date, so a product bought three times can have three dates on the shelf. The system assumes the oldest is sold first and always knows which dates are still there. The dashboard lists what has expired and what expires within 90 days.

## Damaged, expired and lost

Pieces that cannot be sold are written off with a reason. They leave the shelf count and their cost comes off the profit, so the books show the loss instead of hiding it.

## What to buy

The reorder list shows products running low, grouped by the supplier they last came from, ready to turn into an order.

## How it fits with the rest

Stock is shared. A sale on the [website](./website) or at the [counter](./counter) lowers the same number, and a return raises it. The cost price recorded here is what turns sales into [profit](./money).
