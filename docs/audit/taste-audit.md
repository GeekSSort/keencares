# KeenCares storefront: taste-skill audit

Method: the `design-taste-frontend` pre-flight checklist, applied to the live site through agent-browser screenshots (desktop and mobile) and a source review.

**Design Read:** trust-first healthcare e-commerce for Bangladeshi mobile shoppers; a redesign that preserves the brand; colour-blocked and bold. Dials: `DESIGN_VARIANCE` 6, `MOTION_INTENSITY` 5, `VISUAL_DENSITY` 4.

**Project constraints that override the skill:** Tailwind stays 3.4, the project's own icon set, Anek Bangla and Hind Siliguri fonts, and the green/lime tokens (see CLAUDE.md). The skill's Tailwind v4, Phosphor and "avoid Inter" defaults were not applied. Dark mode was not tested.

## Pre-flight results

| Check | Result |
|---|---|
| Zero em/en dashes in visible text | **Fixed.** 56 lines in components and the `daysLabel` helper now use hyphens. Remaining dashes come from product titles in your catalogue (for example "Calcimax Plus 30 Tablets – Calcium…"), which are data, not code |
| Middle-dot separators rationed | **Fixed.** Text separators changed to hyphens or commas |
| Hero fits the viewport; max 4 text elements | Pass. Headline, 12-word sentence, two buttons, plus the delivery card |
| Hero top padding / font scale | Pass |
| No version labels, scroll cues, locale strips | Pass |
| Decorative status dots | Mixed. Dots next to nav and footer category chips are a colour key for the category, so they carry meaning. Accept |
| One marquee per page | Pass (brand strip on home only) |
| Eyebrow restraint | Pass. Small uppercase labels exist only in the delivery card and footer headings, not above section headlines |
| Duplicate CTA intent | Pass. "Shop best sellers" and "See all best sellers" lead to different places; "Track" appears once as a link |
| Section-layout repetition | **Flag (P3).** Best sellers, Trending and New arrivals share one product-rail layout. Consider making one of them a different shape |
| Shape consistency | Pass. Large radii for cards (24/28/32px) and pills for controls, per the project's own rule |
| Real images | Pass. Real product photography throughout. The hero uses product circles and the delivery card, no fake screenshots |
| Button contrast | **Fixed.** Brand green darkened to #00873F; white text on it is 4.6:1 |
| CTA wrap | Pass at 390px and 1440px |
| Navigation on one line, under 80px | **Flag.** Desktop header is about 143px (logo and search row plus category row). It is two rows by design, with the category row sticky |
| Motion motivated, reduced motion honoured | Pass. Hero autoplay, truck animation and card pop-ins respect reduced motion |
| `window.addEventListener("scroll")` | Not used in new code |
| Copy self-audit | Pass. Plain, functional copy. No "Elevate/Seamless/Unleash" phrases |
| Empty and error states | Pass. Empty bag, empty bundles and blog have composed states |
| Page theme lock | Pass. Home keeps one theme; dark mode flips via variables |

## Findings

### P2
1. **Desktop header height (about 143px) breaks the skill's 80px cap.** Intentional and now sticky, but it takes about 16% of a 900px screen. Option: shrink the category row into the main row on scroll. Command: `/impeccable distill`.
2. **Home has three near-identical product rails.** Best sellers, Trending (dark, autoplay) and New arrivals. Trending already differs in colour. Make New arrivals a different layout or merge two. Command: `/impeccable layout`.

### P3
3. **Footer has four tiers of small text and labels** (contact cards, link columns, payments, delivery pills). Dense but organised after the redesign; trim if it still feels heavy.
4. **Support tile copy "Not sure what to pick?"** appears on the hero only while no bundle exists. Fine, but the tile changes between visits.

## Fixed during this audit
- All en/em dashes and text middle dots in components (56 and 3 lines).
- Day ranges, delivery date ranges and the mobile bundle caption.
- Skip link, tap targets and heading order (also in the Impeccable report).

## Not applied, by design
- The skill's stack defaults (Tailwind v4, Phosphor icons, Motion library, non-Inter fonts): they conflict with CLAUDE.md.
- Generated hero photography: the hero uses real products and live data instead.
