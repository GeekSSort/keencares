# Marketing

The owner runs promotions from the admin, without a developer. Each one can be scheduled, so it starts and ends by itself.

## Banners

A banner is a picture with a link, placed between sections of the home page. It has a start and an end time, and a separate picture can be given for phones.

![Banners](../screenshots/admin/banners.png)

## Popups

A popup can show a headline, a picture, a discount code and a button. The owner chooses when it appears (after a wait, when the visitor is about to leave, or on the thank-you page), on which pages, and how many days before the same visitor sees it again. A visitor sees at most one popup per visit, and never in the bag or at checkout.

![Popups](../screenshots/admin/popups.png)

## Discount codes

A code takes a percentage or an amount in taka off an order. It works on the website and at the counter, and can be switched off at any time.

![Discount codes](../screenshots/admin/discount-codes.png)

## Bundles

A bundle groups products at a lower price than buying them one by one. The customer adds the whole set with one tap, and it stays together in the bag.

## Blog

Articles are written in the admin and published on the website. They bring visitors from search and give the shop something to share.

## Knowing what works

The website reports every step of a sale to Google Analytics, Google Ads and Meta, and the server follows each cash-on-delivery order until it is paid, so adverts can be judged by the orders they bring. A purchase is reported once, however it is measured. Setting it up, the events, campaign links, audiences and the product feed: [Ads and analytics](./ads-and-analytics).

The Meta connection below is a different one: it **reads** Meta's spend for the Ads page, with a token that has `ads_read`. The Conversions API token on Shop settings **sends** events.

## Ads: which adverts sell

Admin **Ads** shows which adverts brought orders that stayed, for the last 7, 30 or 90 days. When a visitor arrives from an advert, the website remembers it for 30 days, and the order carries it. The page then shows, for the website orders only:

- the money put into adverts (typed on **Expenses** with the kind *Ads*), the sales that stayed, **ROAS** (sales for each taka spent) and the cost of each order that stayed;
- where orders came from: Facebook and Instagram adverts, Google Ads, free search, other sites, or direct;
- each campaign, with how many of its orders were cancelled. A campaign whose orders mostly cancel looks good in Meta and loses money; it shows red here.

Facebook and Google mark their own clicks, so the channel is always right. The **campaign name** needs one line at the end of the advert's web address (the page shows it): `utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}` for Facebook, `utm_source=google&utm_medium=cpc&utm_campaign={campaignid}` for Google. Orders from before this was switched on show as *Direct*.

### Connecting Meta (Facebook and Instagram)

Connecting adds Meta's own spend, clicks and purchases for every campaign next to the real orders. It is free and takes about 30 minutes the first time. The person doing it must be an **admin of the business** in Meta Business Suite.

1. **Check the advert account belongs to the business.** In Business settings, open *Accounts → Ad accounts*. If the account is missing (adverts were only ever boosted from the Page, so the account belongs to a personal profile), choose *Add*, then *Add an ad account*, and enter its number. Only its admin can do this.
2. **Make a developer app.** Open developers.facebook.com with the same Facebook login, choose *Create app*, type *Business*, and add the **Marketing API**. Meta asks for a phone number once.
3. **Make a system user.** In Business settings, *Users → System users → Add*, role *Admin*. Choose *Add assets*, pick the ad account, and give it *View performance*.
4. **Make the token.** On that system user choose *Generate new token*, pick the app from step 2, tick **ads_read**, and set expiry to *Never* if offered. Copy the token at once; Meta shows it once.
5. **Paste it into Admin → Ads → Connect Meta**: the ad account number (top left of Ads Manager), the token, and, if Meta bills in US dollars, how many taka make 1 dollar. *Save and test* shows the account's name when it works.

If Meta refuses with a message about permission or access level, the app needs Meta's review (App Review and business verification). That takes days and needs the business's documents; until then adverts can still be judged from the orders, with the spend typed on Expenses. The token is stored encrypted and never shown again; *Disconnect* removes it. Meta retires old API versions, so after a long gap an *invalid version* message means setting `META_GRAPH_VERSION` on the server to a newer one.

## How it fits with the rest

Promotions use the shop's real products, prices and stock. A discount lowers the price on the sale itself, so the receipt, any later refund and the [profit](./money) all use what the customer actually paid.
