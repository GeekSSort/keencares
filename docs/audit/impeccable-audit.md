# KeenCares storefront: Impeccable audit

Method: the Impeccable `audit` checklist, using the bundled detector on `storefront/src`, plus a live browser scan (agent-browser) at 1440px and 390px (iPhone 14). The scan measured contrast, tap targets, overflow, heading order, labels, alt text and image attributes.

**Covered by the scripted scan:** home, store, category, categories, product, bundles (6 pages x 2 widths). About, contact, FAQ, delivery, returns, track, login and cart were reviewed by screenshot only, because I stopped the scan early. Checkout, account and order flows were not audited. Dark mode was not tested. No Lighthouse or LCP numbers were taken, so the Performance score is a code review, not a measurement.

## Audit Health Score

| # | Dimension | Before | After fixes | Key finding |
|---|---|---|---|---|
| 1 | Accessibility | 2 | 3 | Contrast fixed (brand green darkened to #00873F); remaining 36-40px touch targets and 3 legacy checkout inputs without a focus ring |
| 2 | Performance | 3 | 3 | Code review only: next/image used, lazy images, no `will-change`; 16 raw `<img>` for user media |
| 3 | Responsive | 2 | 3 | No horizontal overflow on any scanned page; 36px chips and 10px carousel dots were under 44px |
| 4 | Theming | 3 | 3 | Token system and dark vars exist; 106 hard-coded hex values in components |
| 5 | Implementation integrity | 3 | 3 | Coherent, product-specific system; detector found only 3 minor items |
| | **Total** | **13/20** | **15/20** | Good: address the weak dimensions (Accessibility is now limited by touch targets, not contrast) |

Rating bands: 18-20 excellent, 14-17 good, 10-13 acceptable.

## Implementation integrity verdict: PASS

The storefront expresses one system (colour blocks, ink borders, hard shadows, pill controls, Anek Bangla headlines) across home, catalogue, product and info pages. The detector's 3 findings are minor: a side accent border in the cart dropdown (`cart-dropdown/index.tsx:91`) and a top border in `product-details.tsx:139`. Both are small and not template slop.

## Findings

Severity: P0 blocking, P1 major or WCAG AA failure, P2 minor, P3 polish. **Fixed** means applied during this audit and re-scanned.

### P1
1. **Small text on the brand green failed AA (4.04:1).** Footer paragraph, "Browse all" on the hero, "Buy now", labels on the green hero card. Category: Accessibility. WCAG 1.4.3. **Fixed:** brand green moved from `#009245` to `#00873F` (4.6:1 with white), in Tailwind tokens, CSS variables, theme colours, the category theme and the offline page. The logo artwork was left untouched. Small text on green is also at least semibold, footer column labels are white instead of lime (3.7:1 on green), and footer chips sit on a darker tint. Result: zero contrast failures on home and store at both widths.
2. **Green text on white and muted greys under 4.5:1.** `text-blk-green` (4.04:1) used 75 times; `text-blk-ink/30..65` (1.9 to 4.4:1) used 100+ times. **Fixed:** new `blk-leaf` token (`#00733A`, about 6:1; brighter in dark mode) and all muted ink text raised to 70%. Contrast failures dropped from 88 to 28 (mobile home) and 48 to 25 (mobile store).

### P2
3. **Tap targets under 44px on phones.** Category chips (36px), carousel dots (10x24px), sort chip (36px). **Fixed:** all now 44px high. Desktop header links lifted to 39px. Remaining: quantity stepper buttons (40x36), breadcrumb links (20px), "Be the first to review" (about 29px).
4. **No skip link.** Keyboard users had to tab through the header on every page. **Fixed:** "Skip to content" link and `main#main`.
5. **Heading order skipped h1 to h3** on store and category (product cards use h3). **Fixed:** hidden "Products" h2 before the grid.
6. **Focus invisible on 4 controls** (radio, native select, cart quantity select, track form). `outline-none` removed the global focus ring. **Fixed:** visible ring added. Remaining: `address-select`, `payment-container`, `input` (legacy Medusa starter components in checkout) still use `focus:outline-none`.
7. **Text under 12px.** Product-card brand labels at 11px (**fixed**, now 12px); tab bar labels 10.5px (**changed** to 11px, matches native tab bars).

### P3
8. **106 hard-coded hex colours in components** (most in `order/transfer-image` (28) and `mobile-hero` (9)). Mostly colour blocks that mirror tokens. Extract into the existing `blk.*` tokens over time.
9. **Dead CSS:** the "Shop by need" shelf animation. **Fixed** (removed).
10. **Reduced-motion rule** sets `animation-duration: 0.01ms` globally. It keeps a 0.12s transition for state feedback, which is acceptable. Autoplay carousels (hero, Trending) also pause when reduced motion is requested.
11. **Search input** is 23px high inside a 40px+ field; the field itself is the target. Low risk.

### Systemic patterns
- Almost every finding came from shared components (footer, product card, chips). One fix removes a whole class of failures across pages.
- The brand green is the single biggest contrast constraint. Every other contrast issue was a muted-grey or tokenisation problem.

## Positive findings
- Zero horizontal overflow on all 12 scanned views, including 360px.
- Real `alt` text on all meaningful images; decorative images use `alt=""`.
- Landmarks present (`main`, `nav`); `lang="en"`.
- Global `:focus-visible` ring; dialogs use `role="dialog"` and `aria-modal`.
- Self-hosted fonts, no `will-change` overuse, lazy-loaded media.
- Carousels pause on hover, focus and touch.

## Before / after (scripted pages)

| Page | Contrast fails | Tap fails | Tiny text | Heading skip |
|---|---|---|---|---|
| Mobile home | 88 to 28 | 48 to 40 | 19 to 5 | none |
| Mobile store | 48 to 25 | 21 to 3 | 7 to 5 | 1 to 0 |
| Mobile product | 61 to 39 | 20 to 12 | 2 to 1 | none |
| Desktop home | 81 to 33 | 62 to 63 | none | none |
| Desktop store | 44 to 25 | 27 to 28 | none | 1 to 0 |

Desktop tap counts barely move because they count mouse-sized links of 24 to 39px. Those pass WCAG 2.2 AA (24px minimum) but not the 44px touch guideline.

## Recommended actions
1. **[P2] `/impeccable adapt`:** the remaining 36-40px touch targets (quantity stepper, breadcrumbs).
2. **[P2] `/impeccable harden`:** focus rings for the three legacy checkout inputs.
3. **[P3] `/impeccable extract`:** move the hard-coded hex values into tokens.
4. **[P3] `/impeccable polish`:** final pass, then re-run the audit.
