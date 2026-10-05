# The apps

Two apps sit beside the website: a shopping app for customers, and a desktop app for the shop's own computers.

## The shopping app

The shopping app runs on Android and iPhone. It talks to the same shop as the website, so products, prices, the bag and orders are shared.

<div class="pair">

![The shop in the app](../screenshots/app/android-shop.png)
![The bag in the app](../screenshots/app/android-bag.png)

</div>

- **Shelf** is the home screen: what the customer bought, how long each has left, and a Refill button.
- **Shop and Search** show the products by department, standing on shelves.
- **Product** shows photos, the price and saving, how long it lasts, and stock.
- **Bag and checkout** take a cash on delivery order, with the delivery fee set by district.
- **You** is for signing in with an SMS code, seeing past orders and tracking a parcel.

Still to come in the app: bKash and card payment, reviews, bundles, discount codes, dark mode and Bangla.

## The desktop app

The desktop app is a window around the shop's admin, for Windows on the counter PC and for Mac on the owner's computer. It adds what a browser tab cannot do.

![Setting up the desktop app](../screenshots/desktop/setup.png)

- **Printing without a dialog.** Receipts and barcode labels go straight to their printers.
- **The scanner just works.** A serial barcode scanner is read without asking permission each time.
- **Counter mode.** The app opens on the till, full screen, when the computer starts.
- **Selling offline.** If the internet drops, the till keeps selling and sends the sales when it returns. See [The counter](./counter).

The desktop app is installed by hand for now. It does not update itself yet.

## How it fits with the rest

Neither app has data of its own. The shopping app is another way into the [website's](./website) shop, and the desktop app is another way into the admin. What happens in either is in the same stock and the same books a moment later.
