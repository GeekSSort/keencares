# Customers

A customer is a mobile number. The same person is recognised whether they order on the website, buy at the counter or use the app, and everything they bought is kept together.

## Accounts

A customer signs in with their mobile number and a code sent by SMS. There is no password to forget. An order placed without signing in is attached to the account the first time that number signs in.

## Loyalty points

Every delivered order earns points: one for every taka amount the owner chooses (a hundred by default). When the balance reaches the milestone, the whole balance becomes a voucher worth taka off — one code, one order. The customer finds it on the Loyalty page of their account and types it into the bag like any discount code, or gives their number at the counter and lets the till use the points.

Because the customer is the number, purchases on the website and at the counter fill the same balance. Points are only earned when an order is really delivered, so a fake order earns nothing. The owner sets the rules on the admin's Loyalty page and can add or take points by hand; every correction is recorded in the History.

## The customer's shelf

The shelf is the idea the shop is built around. Each product a customer buys stands on their shelf and counts down the days it should last. When it is nearly finished, one tap orders it again.

<div class="pair">

![The shelf in the mobile app](../screenshots/app/android-shelf.png)
![A product showing how long it lasts](../screenshots/app/android-product.png)

</div>

The countdown uses one number per product, "lasts about so many days", multiplied by how many were bought. A product with no number is still listed, without a countdown.

## Reminders

Reminders is the shop's side of the same idea. It lists who is about to run out of what, with one button to remind them.

![Reminders](../screenshots/admin/reminders.png)

- **Who gets an SMS.** Only customers who agreed to messages at checkout. Everyone else is reached by WhatsApp or a phone call, and staff record that they did it.
- **Automatic reminders.** The owner can let the system send them a set number of days before a product runs out, one message per customer however many products are due.
- **Did it work.** The page shows how many reminded customers bought again.
- **Stopping.** A customer who asks not to be contacted is taken off every list with one button.

A customer who leaves the website with products still in the bag can also get one SMS, if they agreed to messages.

## Reviews

Customers rate products and can attach photos. Staff approve reviews before they appear, and a review from a real order is marked as a verified buyer.

## Support

A message sent from the contact form becomes a ticket with a number. The customer gets an SMS receipt, and staff answer it from the Support page, which shows what is due.

![Support](../screenshots/admin/support.png)

## How it fits with the rest

Reminders work because the system already knows what each number bought, from the [website](./orders) and the [counter](./counter) alike. A reminder that works becomes a new order, and the countdown starts again by itself.
