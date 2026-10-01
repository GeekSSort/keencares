# Phone app brief (KeenCares storefront) — read fully before editing

Owner decision: phones (< 1024px, Tailwind `small:` = desktop) must feel like a **native iOS app**, not a shrunk website.
Direction: **iOS-style**, **calm app surfaces with bold accents**. **Desktop (≥1024px) must look exactly as it does now.**

## Hard rules
1. Desktop unchanged. Phone-only changes go in base classes with the previous value restored under `small:`
   (e.g. `text-[28px] small:text-[88px]`), or render separate markup: phone block `small:hidden`, desktop block `hidden small:block`
   when the structure must differ. Verify desktop at 1440px after your change.
2. Only edit the files/routes you were assigned. Do NOT edit: `src/styles/globals.css`, `tailwind.config.js`,
   `src/modules/mobile/*`, `src/modules/common/icons/kc-icons.tsx`, `src/modules/layout/**`, `src/app/[countryCode]/(main)/layout.tsx`,
   `template.tsx`, `localized-client-link`, `product-preview` (unless assigned). If you need a primitive change, say so in your report.
3. No git commands. Run `npx tsc --noEmit` and `npx eslint <your files> --quiet` from `/home/claude/kc/storefront` and fix your errors
   (other agents edit in parallel — ignore errors in files you don't own, but mention them).
4. No emoji as icons, no eyebrow/kicker labels above headings, no 01/02 numbering, no bounce easing, no new hard offset shadows.

## What already exists (use it)
- **Top bar** (`modules/mobile/top-bar.tsx`, rendered by the layout, phones only): home = logo + sticky search field;
  product pages = floating round back/share/bag buttons over the photo, turning solid after scrolling ~85vw; every other route =
  back chevron + a small title that fades in when the page's first `<h1>` (inside `<main>`) scrolls under the 52px bar.
  ⇒ **Every phone screen must start with a large title `<h1>`** (except home and product pages) and must NOT render its own breadcrumbs
  or banner on phones. The bar is sticky (`top-0`), 52px + safe area; use `top-[var(--kc-head)]` for your own sticky elements.
- **Tab bar** (phones): Home `/`, Categories `/categories`, Search (opens full-screen search via `window.dispatchEvent(new Event("kc:open-search"))`),
  Bag `/cart`, Account `/account`. It is 54px + `env(safe-area-inset-bottom)` tall; the layout already pads the page bottom for it.
  It is hidden on product pages (they have a sticky buy bar).
- **Primitives** in `@modules/mobile/list`: `ListGroup({title?, footer?})`, `ListRow({title, subtitle?, value?, icon?, tint?, href?, external?, onClick?, chevron?, danger?, trailing?})`
  (iOS inset-grouped rows, 52px min height, tinted 30px icon squares — tint is Tailwind classes like `"bg-blk-sky text-blk-ink"`),
  `LargeTitle({title, sub?})` (phone-only h1, 34px, `small:hidden`), `SectionHead({title, href?, action?})` (21px heading + green "See all").
- **Sheet** `@modules/mobile/sheet` default export: `<Sheet open onClose title footer?>…</Sheet>` — iOS bottom sheet, swipe-down/Escape to close.
- **Icons** `import { Icon } from "@modules/common/icons/kc-icons"` → `<Icon name="…" size={20} />`. Names: truck, box, cash, card, phone, mobile, pin, chat,
  mail, return, lock, bag, gift, home, user, receipt, check, x, camera, pill, help, alert, pencil, repeat, bolt, tag, heart, file, shield, calendar, send,
  thumb, flame, sparkle, play, external, arrow, clock, star, back, forward, down, share, sliders, search, grid, plus, minus, moon, sun, logout, info, sort.
- Screen transitions: every `LocalizedClientLink` already pushes forward (iOS slide). Nothing to do.
- Phone CSS already makes `border-2` → 1px, `border-blk-ink` → ink/13%, and removes hard offset shadows. Don't fight it.
- Theme: colours are CSS variables; dark mode works if you use `bg-white`, `bg-blk-paper`, `text-blk-ink`, `/opacity` variants. No raw hex for surfaces/text.

## iOS phone language
- Gutters 16px (`px-4`; `content-container` already gives 16px on phones). Grouped screens use `bg-blk-paper` page background with white `rounded-2xl` groups.
- Type: large title 34px/800; section heads 21px/800; body 16–17px; secondary 13–15px `text-blk-ink/55-60`. `.kc-shout` only as a bold accent (prices, a deal headline), ≤ 40px on phones.
- Rhythm: 24–32px between sections on phones (not 64–96px). Card radius 16–20px. Tap targets ≥ 44px. Press feedback: `active:bg-blk-paper` / `active:scale-[0.98]` / `active:opacity-60`.
- Lists over cards: settings-like data = `ListGroup/ListRow`; long content = expandable rows or sheets, not stacked desktop panels.
- Sticky bottom action bar for the screen's primary action (checkout, place order, add to bag): white/85 + `backdrop-blur-xl`, hairline top border,
  `pb-[max(env(safe-area-inset-bottom),12px)]`, sits above the tab bar where the tab bar is visible (`bottom-[calc(54px+env(safe-area-inset-bottom))]`) or at `bottom-0` where it isn't.
- Horizontal scrollers: `overflow-x-auto no-scrollbar snap-x snap-mandatory`, bleed to the screen edge with `-mx-4 px-4 scroll-px-4`.
- Bold accents = category colours (lime, sun, rose, sky, green), discount badges, primary buttons. Everything else calm.

## Verify (you can see screenshots with the Read tool)
Dev server: http://localhost:8000 (country `bd`). Playwright at `/home/claude/.npm-global/lib/node_modules/playwright`:
```js
const { chromium, devices } = require('/home/claude/.npm-global/lib/node_modules/playwright');
const b = await chromium.launch({args:['--disable-dev-shm-usage','--no-proxy-server']});
const ctx = await b.newContext({ ...devices['iPhone 13'] });           // phone
// also check: { viewport:{width:360,height:740} } (small Android), colorScheme:'dark', and desktop { viewport:{width:1440,height:900} }
```
Take viewport screenshots (not only full-page) at a few scroll positions, look at them, fix, then one confirming round. Check `document.documentElement.scrollWidth === innerWidth` (no sideways scroll).
Put scratch files in `/tmp/claude-0/-home-claude-keencares/89923612-73cd-5d5f-818f-e2d88c391029/scratchpad/<your-name>/`.

## Report back (≤ 250 words)
Files changed, what the phone screen now does, anything left undone, any primitive changes you'd like.
