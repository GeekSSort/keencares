# Orders, payment and delivery

This part takes an order from "Place order" to the customer's door, and makes sure the shop is paid.

## Checkout

Checkout is one page. The customer gives a name, a mobile number, a district and an address, and picks how to pay. Nothing else is asked.

![Checkout](../screenshots/web/checkout.png)

- **Delivery fee** is set by district: one fee inside Dhaka, another outside. Above an amount the owner chooses, delivery is free, and the page shows how much more to add to reach it.
- **Payment** can be cash on delivery, bKash, or SSLCommerz, which covers cards, Nagad, Rocket and net banking.
- **Discount codes** are typed on the same page.

## Stopping fake orders

Cash on delivery invites orders nobody intends to receive. Three things cut them down:

1. The customer gets an SMS with a link to confirm the order.
2. Each mobile number gets a risk score, from its own history with the shop and from the courier's delivery record for that number.
3. Staff can call to confirm before anything is packed.

## The Order desk

Staff work website orders from one list, the Order desk. An order is confirmed or cancelled from its row.

![The Order desk](../screenshots/admin/order-desk.png)

- **Book a courier** with one click, with Steadfast, Pathao or CarryBee. The customer is sent the tracking code by SMS.
- **Status updates itself.** The shop asks the courier every 30 minutes and moves the order along.
- **Print** an invoice. It carries the order number as a barcode, so a return can be scanned later.

## Messages the customer gets

The shop writes to customers by SMS, in Bangla, kept short. An order is acknowledged, confirmed, shipped with a tracking code, and delivered. A customer who gave an e-mail address also gets an order e-mail. If the SMS service fails, the order still goes through.

## Paid orders are checked twice

When a customer pays by bKash or card, the shop does not trust the page the customer comes back on. It asks the payment company directly whether the money arrived before it accepts the order.

## How it fits with the rest

A confirmed order takes its products off the [stock](./stock). Its value counts in the day's [sales and profit](./money), and unpaid cash on delivery is shown as money still to come. The products join the [customer's shelf](./customers).

::: warning Not yet tried with real accounts
bKash, SSLCommerz and courier booking are built and tested against stand-ins. They have not yet run with the shop's real accounts. See [What is left](./whats-left).
:::
