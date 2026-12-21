/**
 * The customer screen's motion (21 Dec 2026, the owner: "the customer screen will have beautiful animations"). One
 * stylesheet for both customer screens: the full till's (routes/counter/customer-screen.tsx) and the offline till's
 * (desktop/till.html keeps a copy; customer-motion.unit.spec.ts fails when they differ, so no backticks or "${" here).
 *
 * Only transform and opacity move (box-shadow on the photo's glow), so a counter PC draws it on the graphics card.
 * Everything stops for a person who has asked their computer for less motion; the total then jumps, the confetti and
 * the sparkles are not drawn.
 *
 * Mount-only animations run once when a thing appears (React keeps it mounted afterwards). The offline till redraws its
 * page as HTML text, so it marks what did not change with "still" (no animation) and only the new parts move.
 */
export const MOTION_CSS = `
.aur{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.aur i{position:absolute;border-radius:50%;will-change:transform}
.aur i:nth-child(1){width:75vmax;height:75vmax;left:-30vmax;top:-38vmax;background:radial-gradient(closest-side,rgba(189,235,59,.20),transparent);animation:kc-drift1 26s ease-in-out infinite alternate}
.aur i:nth-child(2){width:80vmax;height:80vmax;right:-34vmax;bottom:-42vmax;background:radial-gradient(closest-side,rgba(0,135,63,.42),transparent);animation:kc-drift2 32s ease-in-out infinite alternate}
.aur i:nth-child(3){width:46vmax;height:46vmax;left:34vw;top:30vh;background:radial-gradient(closest-side,rgba(126,224,168,.10),transparent);animation:kc-drift3 38s ease-in-out infinite alternate}
.aur b{position:absolute;bottom:-12px;width:var(--s,6px);height:var(--s,6px);border-radius:50%;background:#BDEB3B;box-shadow:0 0 12px rgba(189,235,59,.8);opacity:0;animation:kc-rise var(--t,14s) linear var(--w,0s) infinite}
@keyframes kc-drift1{to{transform:translate(16vw,12vh) scale(1.15)}}
@keyframes kc-drift2{to{transform:translate(-14vw,-10vh) scale(1.1)}}
@keyframes kc-drift3{0%{transform:translate(0,0) scale(1)}50%{transform:translate(-18vw,8vh) scale(1.3)}100%{transform:translate(10vw,-14vh) scale(.9)}}
@keyframes kc-rise{0%{transform:translate(0,0);opacity:0}12%{opacity:.7}85%{opacity:.25}100%{transform:translate(var(--x,0),-108vh);opacity:0}}
.band{overflow:hidden}
.band:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent);transform:translateX(-100%);animation:kc-sweep 3.4s ease-in-out 1s infinite}
@keyframes kc-sweep{60%,100%{transform:translateX(100%)}}
.up{animation:kc-up .8s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0)*110ms)}
@keyframes kc-up{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:none}}
.hero em{font-style:normal}
.shine{background:linear-gradient(100deg,#fff 42%,#EFFFC4 50%,#fff 58%) 0 0/260% 100% no-repeat;-webkit-background-clip:text;background-clip:text;color:transparent;animation:kc-shine 5s ease-in-out 1.2s infinite}
@keyframes kc-shine{from{background-position:100% 0}55%,to{background-position:0 0}}
.perk{animation:kc-up .8s cubic-bezier(.2,.8,.2,1) both,kc-bob 5s ease-in-out infinite;animation-delay:calc(var(--i,0)*110ms),calc(var(--i,0)*700ms)}
@keyframes kc-bob{50%{translate:0 -7px}}
.main>.card{animation:kc-from-left .6s cubic-bezier(.2,.9,.25,1) both}
.main>.side{animation:kc-from-right .6s cubic-bezier(.2,.9,.25,1) .08s both}
@keyframes kc-from-left{from{opacity:0;transform:translateX(-36px)}to{opacity:1;transform:none}}
@keyframes kc-from-right{from{opacity:0;transform:translateX(36px)}to{opacity:1;transform:none}}
.row{position:relative;animation:kc-row .5s cubic-bezier(.2,.9,.25,1) both}
@keyframes kc-row{from{opacity:0;transform:translateX(44px)}to{opacity:1;transform:none}}
.row .fl{position:absolute;inset:0 -2vw;z-index:-1;pointer-events:none;background:linear-gradient(90deg,rgba(189,235,59,.55),rgba(189,235,59,0) 85%);animation:kc-fade 1.2s ease-out both}
.rows{isolation:isolate;overflow-x:hidden}
@keyframes kc-fade{from{opacity:1}to{opacity:0}}
.q.bump{animation:kc-bump .5s cubic-bezier(.3,1.8,.5,1)}
@keyframes kc-bump{0%{transform:scale(1)}40%{transform:scale(1.4);background:#BDEB3B}100%{transform:scale(1)}}
.just{animation:kc-just .6s cubic-bezier(.2,.9,.25,1) both}
@keyframes kc-just{from{opacity:0;transform:translateY(20px) scale(.96)}to{opacity:1;transform:none}}
.just .ph{animation:kc-photo .7s cubic-bezier(.3,1.6,.5,1) .05s both,kc-glow 1.3s ease-out .3s}
@keyframes kc-photo{from{opacity:0;transform:scale(.55) rotate(-10deg)}to{opacity:1;transform:none}}
@keyframes kc-glow{from{box-shadow:0 0 0 0 rgba(189,235,59,.85)}to{box-shadow:0 0 0 24px rgba(189,235,59,0)}}
.pay{position:relative;overflow:hidden;isolation:isolate}
.pay .pp{position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(circle at 25% 85%,rgba(255,255,255,.75),transparent 60%);animation:kc-fade .9s ease-out both}
.save{animation:kc-pop-in .55s cubic-bezier(.3,1.6,.5,1) both}
.ln.disc{animation:kc-disc .6s cubic-bezier(.2,.9,.25,1) both}
@keyframes kc-disc{from{opacity:0;transform:translateX(-20px)}to{opacity:1;transform:none}}
.way{animation:kc-way .55s cubic-bezier(.2,.9,.25,1) both}
.way .mk{animation:kc-pop-in .55s cubic-bezier(.3,1.6,.5,1) .12s both}
@keyframes kc-way{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@keyframes kc-pop-in{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
.wash{position:absolute;right:22vw;bottom:26vh;z-index:-1;width:26vmax;height:26vmax;margin:-13vmax;border-radius:50%;pointer-events:none;border:3px solid currentColor;box-shadow:0 0 34px currentColor,inset 0 0 34px currentColor;opacity:0;transform:scale(.2);animation:kc-wash 1.5s cubic-bezier(.2,.7,.2,1) forwards}
.wash+.wash{animation-delay:.28s}
@keyframes kc-wash{0%{opacity:.95;transform:scale(.2)}100%{opacity:0;transform:scale(3.4)}}
.tick{position:relative;animation:kc-pop-in .6s cubic-bezier(.3,1.7,.5,1) both}
.tick path{stroke-dasharray:22;stroke-dashoffset:22;animation:kc-draw .55s ease-out .35s forwards}
@keyframes kc-draw{to{stroke-dashoffset:0}}
.tick .rg{position:absolute;inset:0;border-radius:50%;border:3px solid #BDEB3B;opacity:0;animation:kc-ripple 1.8s ease-out .3s 2}
.tick .rg+.rg{animation-delay:.8s}
@keyframes kc-ripple{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(2.2)}}
.change{animation:kc-pop-in .7s cubic-bezier(.3,1.5,.5,1) .55s both}
.conf{position:absolute;inset:0;z-index:2;overflow:hidden;pointer-events:none}
.conf i{position:absolute;left:var(--ox);top:var(--oy);width:var(--s);height:calc(var(--s)*var(--h,.5));border-radius:var(--b,2px);background:var(--c);opacity:0;animation:kc-conf var(--t) cubic-bezier(.12,.65,.35,1) var(--d) forwards}
@keyframes kc-conf{0%{opacity:1;transform:translate(0,0) rotate(0)}30%{opacity:1;transform:translate(calc(var(--x)*.75),var(--u)) rotate(calc(var(--r)*.4))}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}
.still{animation:none!important}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}.aur b,.conf,.wash,.tick .rg{display:none}.tick path{stroke-dashoffset:0}}
`

/** The drifting lights and rising sparkles behind the screen, as HTML (the same in both screens). */
export const AMBIENT_HTML =
  '<div class="aur" aria-hidden="true"><i></i><i></i><i></i>' +
  [[8, 5, 16, 0, 40], [19, 4, 19, 6, -30], [31, 7, 14, 2, 60], [44, 5, 21, 9, -50], [57, 4, 17, 4, 30], [69, 6, 15, 11, -40], [81, 5, 20, 1, 50], [92, 4, 18, 7, -20]]
    .map(([left, s, t, w, x]) => `<b style="left:${left}%;--s:${s}px;--t:${t}s;--w:${w}s;--x:${x}px"></b>`).join("") +
  "</div>"

/**
 * Confetti for the thank-you screen: a burst out of the tick and two cannons firing up from the bottom corners, every
 * piece falling past the bottom edge. The same pieces every time (no random), so both screens draw the same thing.
 */
export function confettiHtml(n = 84): string {
  const colours = ["#BDEB3B", "#00873F", "#FFFFFF", "#E2136E", "#FFD84D", "#7EE0A8"]
  const r = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
  let out = ""
  for (let i = 0; i < n; i++) {
    const kind = i % 3 // 0 the burst, 1 the left cannon, 2 the right cannon
    let ox: string, oy: string, x: number, u: number, y: number
    if (kind === 0) {
      const angle = r(i, 1) * Math.PI * 2
      const reach = 16 + r(i, 2) * 30
      ox = "50%"; oy = "30%"
      x = Math.cos(angle) * reach
      u = Math.min(-6, Math.sin(angle) * reach * 0.6 - 14)
      y = 80 + r(i, 3) * 20
    } else {
      const side = kind === 1 ? 1 : -1
      ox = kind === 1 ? "0%" : "100%"; oy = "100%"
      x = side * (14 + r(i, 1) * 46)
      u = -(52 + r(i, 2) * 38)
      y = 8 + r(i, 3) * 10
    }
    const round = i % 4 === 0
    out += `<i style="--ox:${ox};--oy:${oy};--x:${Math.round(x)}vw;--u:${Math.round(u)}vh;--y:${Math.round(y)}vh;--r:${Math.round((r(i, 4) - 0.5) * 1440)}deg;--d:${(r(i, 5) * 0.35 + (kind ? 0.25 : 0.1)).toFixed(2)}s;--t:${(2.4 + r(i, 6) * 1.6).toFixed(2)}s;--s:${Math.round(10 + r(i, 7) * 10)}px;--c:${colours[Math.floor(r(i, 8) * colours.length)]}${round ? ";--h:1;--b:50%" : ""}"></i>`
  }
  return `<div class="conf" aria-hidden="true">${out}</div>`
}

/**
 * The total rolling to its new amount: calls draw(value) every frame for about half a second, in the window the number
 * is shown in (the customer screen's own window keeps drawing while the till's tab is behind it). "wait" holds it at its
 * start first (the change waits for its card to pop in, or it would finish counting unseen). Returns a stop function.
 */
export function rollNumber(win: Window, from: number, to: number, draw: (v: number) => void, ms = 550, wait = 0): () => void {
  if (from === to || win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { draw(to); return () => {} }
  let stop = false
  const start = win.performance.now() + wait
  const step = (now: number) => {
    if (stop) return
    const p = Math.max(0, Math.min(1, (now - start) / ms))
    const e = 1 - Math.pow(1 - p, 3)
    draw(p < 1 ? Math.round(from + (to - from) * e) : to)
    if (p < 1) win.requestAnimationFrame(step)
  }
  win.requestAnimationFrame(step)
  return () => { stop = true }
}
