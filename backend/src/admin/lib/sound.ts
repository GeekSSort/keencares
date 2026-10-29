/**
 * Till sounds, made with the browser's Web Audio (no sound files): a short scanner beep when a product is added,
 * a low double buzz for a refusal, and a cash-register "ka-ching" when a sale is completed. Staff switch them
 * off with the bell on the till; the choice is kept in this browser.
 */
const KEY = "kc-till-sound"
export const soundOn = () => { try { return localStorage.getItem(KEY) !== "off" } catch { return true } }
export const setSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off") } catch { /* kept for this visit only */ } }

let ctx: AudioContext | undefined
const audio = () => {
  const AC = window.AudioContext || (window as any).webkitAudioContext
  if (!AC) return undefined
  ctx ||= new AC()
  if (ctx.state === "suspended") ctx.resume().catch(() => {})
  return ctx
}
// browsers keep sound locked until the page has been touched once; a serial scanner is not a touch, so unlock on the first one
if (typeof window !== "undefined") for (const e of ["pointerdown", "keydown"]) window.addEventListener(e, () => { try { audio() } catch { /* no sound */ } }, { once: true })

// notes: [start s, pitch Hz, length s, wave, loudness]
const SOUNDS: Record<string, [number, number, number, OscillatorType, number][]> = {
  add: [[0, 1850, 0.07, "square", 0.08]],
  error: [[0, 220, 0.14, "sawtooth", 0.09], [0.18, 190, 0.2, "sawtooth", 0.09]],
  sale: [[0, 1320, 0.1, "triangle", 0.2], [0.09, 1760, 0.45, "triangle", 0.2], [0.09, 3520, 0.3, "sine", 0.05]],
}

export function play(kind: "add" | "error" | "sale") {
  if (!soundOn()) return
  try {
    const c = audio()
    if (!c) return
    for (const [at, hz, len, wave, vol] of SOUNDS[kind]) {
      const o = c.createOscillator()
      const g = c.createGain()
      const t = c.currentTime + at
      o.type = wave
      o.frequency.value = hz
      g.gain.setValueAtTime(vol, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + len) // fade out so it ends without a click
      o.connect(g).connect(c.destination)
      o.start(t)
      o.stop(t + len + 0.02)
    }
  } catch { /* a missing sound must never break a sale */ }
}
