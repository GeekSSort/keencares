// Draws the installer pictures in desktop/assets: the Mac disk image background (background.png, @2x) and the
// Windows wizard's side panel and header (installerSidebar.bmp, installerHeader.bmp: 24-bit, which NSIS wants).
// Run from desktop/:  NODE_PATH=../e2e/node_modules node tools/installer-art.cjs   (uses the e2e Playwright)
const { chromium } = require('playwright')
const fs = require('fs')
const A = require('path').join(__dirname, '..', 'assets') + '/'
const OUT = process.argv[2] || A
const icon = 'data:image/png;base64,' + fs.readFileSync(A + 'icon.png').toString('base64')
const light = fs.readFileSync(A + 'logo-light.svg', 'utf8')
const svg = (s) => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64')
const wordLight = svg(light)
const wordDark = svg(light.replace(/#E4EEE7/gi, '#0E281A'))
const font = "'Helvetica Neue', Helvetica, Arial, 'Kohinoor Bangla', 'Bangla Sangam MN', sans-serif"

const dmg = `<body style="margin:0"><div style="width:540px;height:380px;font-family:${font};overflow:hidden;background:#F4F8F1;position:relative">
  <div style="position:absolute;inset:0;background:radial-gradient(420px 260px at 85% -10%, #E6F6B8 0%, transparent 70%), radial-gradient(360px 220px at -5% 110%, #DDEFE2 0%, transparent 70%)"></div>
  <img src="${wordDark}" style="position:absolute;left:28px;top:24px;height:30px">
  <div style="position:absolute;left:28px;top:66px;font-size:15px;font-weight:600;color:#0D331D">Drag KeenCares onto Applications to install it</div>
  <div style="position:absolute;left:28px;top:88px;font-size:13px;color:#3D5A4A">KeenCares আইকনটি Applications ফোল্ডারে টেনে আনুন</div>
  <svg style="position:absolute;left:205px;top:170px" width="130" height="60" viewBox="0 0 130 60">
    <path d="M8 34 C 40 6, 88 6, 112 30" fill="none" stroke="#00873F" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 10"/>
    <path d="M100 18 L 116 33 L 96 38" fill="none" stroke="#00873F" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
  <div style="position:absolute;left:0;right:0;bottom:20px;text-align:center;font-size:12px;color:#5B7366">Then open KeenCares from Applications or Launchpad &nbsp;·&nbsp; তারপর Applications থেকে খুলুন</div>
</div></body>`

const side = `<body style="margin:0"><div style="width:164px;height:314px;font-family:${font};overflow:hidden;background:linear-gradient(170deg,#14472A 0%,#0D331D 55%,#092416 100%);position:relative">
  <svg style="position:absolute;right:-40px;bottom:-30px;opacity:.16" width="190" height="190" viewBox="0 0 100 100"><g fill="#E0FA58">
    <path d="M20 95 C 40 60, 60 40, 95 20" fill="none" stroke="#E0FA58" stroke-width="3"/>
    <ellipse cx="45" cy="62" rx="7" ry="15" transform="rotate(35 45 62)"/><ellipse cx="62" cy="45" rx="7" ry="15" transform="rotate(35 62 45)"/>
    <ellipse cx="78" cy="31" rx="6" ry="13" transform="rotate(35 78 31)"/><ellipse cx="60" cy="72" rx="7" ry="15" transform="rotate(-55 60 72)"/>
    <ellipse cx="77" cy="56" rx="7" ry="15" transform="rotate(-55 77 56)"/></g></svg>
  <img src="${icon}" style="position:absolute;left:34px;top:40px;width:96px;height:96px">
  <img src="${wordLight}" style="position:absolute;left:0;right:0;margin:auto;top:148px;width:128px">
  <div style="position:absolute;left:14px;right:14px;top:196px;height:2px;background:#E0FA58;border-radius:2px;width:28px;margin:auto"></div>
  <div style="position:absolute;left:12px;right:12px;top:208px;text-align:center;font-size:11px;line-height:15px;color:#CFE3D6">The shop's till<br>and back office</div>
</div></body>`

const head = `<body style="margin:0;width:150px;height:57px;font-family:${font};overflow:hidden;background:#fff;display:flex;align-items:center;justify-content:flex-end;gap:7px;padding-right:8px;box-sizing:border-box">
  <img src="${wordDark}" style="height:20px">
  <img src="${icon}" style="width:38px;height:38px">
</body>`

// 24-bit bottom-up BMP from the page's own pixels (no alpha: NSIS draws 32-bit ones badly)
const bmp = async (page, w, h) => {
  const png = (await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } })).toString('base64')
  const b64 = await page.evaluate(async ({ png, w, h }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, w, h).data
    const row = Math.ceil((w * 3) / 4) * 4, size = 54 + row * h, b = new DataView(new ArrayBuffer(size))
    b.setUint16(0, 0x4d42, true); b.setUint32(2, size, true); b.setUint32(10, 54, true); b.setUint32(14, 40, true)
    b.setInt32(18, w, true); b.setInt32(22, h, true); b.setUint16(26, 1, true); b.setUint16(28, 24, true); b.setUint32(34, row * h, true)
    b.setInt32(38, 2835, true); b.setInt32(42, 2835, true)
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const s = ((h - 1 - y) * w + i) * 4, o = 54 + y * row + i * 3
      b.setUint8(o, d[s + 2]); b.setUint8(o + 1, d[s + 1]); b.setUint8(o + 2, d[s])
    }
    let t = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192))
    return btoa(t)
  }, { png, w, h })
  return Buffer.from(b64, 'base64')
}

;(async () => {
  const browser = await chromium.launch()
  for (const scale of [1, 2]) {
    const p = await browser.newPage({ viewport: { width: 540, height: 380 }, deviceScaleFactor: scale })
    await p.setContent(dmg); await p.waitForTimeout(300)
    await p.screenshot({ path: OUT + (scale === 1 ? 'background.png' : 'background@2x.png') })
    await p.close()
  }
  for (const [html, w, h, name] of [[side, 164, 314, 'installerSidebar'], [head, 150, 57, 'installerHeader']]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } })
    await p.setContent(html); await p.waitForTimeout(300)
    fs.writeFileSync(OUT + name + '.bmp', await bmp(p, w, h))
    await p.close()
  }
  await browser.close()
  process.exit(0)
})().catch((e) => { console.error(e); process.exit(1) })
