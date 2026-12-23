---
target: every page and feature (snapshot filed under the home page)
total_score: 24
max_score: 36
na_heuristics: 7
p0_count: 0
p1_count: 12
timestamp: 2026-10-03T11-30-38Z
slug: storefront-src-app-countrycode-main-page-tsx
---
Method: dual-agent (A: one design reviewer per area, six in total · B: two detector/browser runs)

# KeenCares storefront critique (2026-10-03)

Scope: home, browsing (categories, shop, search, mega menu), product page, bag/checkout/thank-you/tracking, account, content pages (info pages, blog, bundles, not found). Desktop 1440 and phone 390. Admin not reviewed.

## Scores (Nielsen, 0-4 each)

| Area | Score | Band |
|---|---|---|
| Home (Persuade; heuristic 7 n/a) | 24/36 | Acceptable |
| Browsing | 23/40 | Acceptable |
| Product page | 24/40 | Acceptable |
| Bag, checkout, thank-you, tracking | 25/40 | Acceptable |
| Account | 23/40 | Acceptable |
| Content pages | 26/40 | Acceptable |

Home heuristics: 1 status 3 · 2 real world 3 · 3 control 3 · 4 consistency 2 · 5 error prevention 3 · 6 recognition 3 · 7 n/a · 8 minimalist 2 · 9 error recovery 2 · 10 help 3.

## Design specificity
Desktop is authored and distinctive (shout type, colour blocks, ink borders, hard shadows, mascot, order story). The phone layer is an iOS-settings clone on almost every page and carries little of the brand, and most traffic is phones. Profile, Addresses and the address modal are untouched starter screens. The home hero sells categories and a slogan, not products.

Detector: CLI found 0 findings on home sources and 4 on the rest (border rules on ink dividers, judged house style). Browser detector: home 13 desktop / 23 phone, mostly false positives (fixed-height pills, off-screen carousel slides, intentional cartoons). Real signals: Bangla summary line-height 1.02; line length ~134 chars on FAQ and policy text, ~103 on home Quick answers, ~117 on product reviews line; blog h1 followed by h3.

## Priority issues (no P0)
1. [P1] Originality is claimed, never evidenced: home, product cards, product page. Product facts card is empty for all 367 products; licence fields empty.
2. [P1] Home hero sells categories and a slogan; first purchasable product is on screen 2 on phones; "Top deal" is the max-discount item.
3. [P1] Product page: Add to bag then Buy now doubles the quantity (confirmed, ৳255 became ৳510).
4. [P1] Product description is an undesigned text dump with visible SEO keyword lists; buries reviews.
5. [P1] Search with no results and out-of-range pages render blank.
6. [P1] Phones have no filter on category/search pages; filtering thin everywhere.
7. [P1] "Track this order" opens a blank tracking form.
8. [P1] Phone checkout inputs ~1.5:1 border contrast; errors not linked to fields (no aria-invalid / aria-describedby).
9. [P1] Account dark mode broken on Profile and address modal (invisible labels and Edit buttons).
10. [P1] Profile/Addresses are starter screens: "PHONE null", no password change, US-shaped address form with required postal code, phone not validated.
11. [P1] Contact form and stock-alert show raw validator text for a bad phone number.
12. [P1] Blog share buttons share an empty URL.
13. [P2] Bangla summaries set with display class (line-height 1.02); "1-2 days কর্মদিবস".
14. [P2] No section navigation on phone info pages (Terms ~5,300px).
15. [P2] Policy and FAQ text ~125-134 chars per line on desktop.
16. [P2] Desktop thank-you totals card clipped by the hero.
17. [P2] Remove (bag line, address) is instant with no undo; 32px stepper/trash targets.
18. [P2] Sign-in offers five ways in; password leads though SMS is the stated identity channel.
19. [P2] Header breaks around 1100px (logo shrinks, nav labels wrap).
20. [P2] Home: too many identical rails; Supplements shelf repeats Best sellers.
21. [P2] Review dialog and video dialog do not trap focus; phone product top-bar icons vanish in dark mode.
22. [P2] Quick-add hidden until hover on desktop, 40px on phones, near-invisible in dark mode.
23. [P2] No pending state on sort/filter/pagination.

## Persona red flags
Casey (distracted phone user): hero fills first screen with no buy action; 32-40px targets on steppers, quick-add, sign-in tabs; no filters; typed checkout details lost on reload; blank tracking form.
Jordan (first-timer): "100% original" unexplained everywhere; five sign-in routes; "Waiting for your confirmation" right after thank-you; raw validator errors; no Bangla in the purchase flow.
Riley (stress tester): blank no-results page; doubled quantity; "PHONE null"; empty share URL; district search "dhaka" returns 14 rows.

## Questions
- Should phones keep the iOS-settings look, or carry the brand?
- If authenticity is the objection, why is the loudest thing on every card a discount?
- Could the thank-you page hold the confirm button so the flow ends on "Confirmed" and not "Waiting"?
