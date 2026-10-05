// A blackout rehearsal for developers. It plays a whole outage against the local backend, through a small relay
// that stands in for "the internet", in two runs of the app so that closing the app in the middle is part of it:
//
//   KC_REHEARSE=sell   sign in, save the catalogue copy, note the shop's numbers, cut the connection,
//                      ring up five different sales on the offline till, then CLOSE THE APP with them unsent
//   KC_REHEARSE=sync   open the app again with the connection back, let it send them, then check on the
//                      server that every sale is there once, with the right total, payment, pieces and stock,
//                      and that the drawer and the day's totals moved by exactly what was sold
//
//   npm run rehearse   runs both (needs KC_E2E_EMAIL / KC_E2E_PASSWORD of a test admin, e.g. from e2e/.env)
//
// One line per check; exit code 0 only if every check held. It leaves five test sales in the local database.
// Not shipped in the installers.
const fs = require("node:fs")
const http = require("node:http")
const path = require("node:path")
const { session } = require("electron")

module.exports = async function rehearse(app, hooks) {
  const phase = process.env.KC_REHEARSE
  const PORT = 9017
  const TARGET = { host: "localhost", port: 9000 }
  const NOTES = path.join(app.getPath("userData"), "rehearsal.json")
  const server = `http://localhost:${PORT}`
  const ses = session.defaultSession
  const checks = []
  const check = (name, ok, detail = "") => { checks.push(!!ok); console.log(`[rehearse] ${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`) }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const same = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01
  const r2 = (n) => Math.round(n * 100) / 100

  // the relay: while it runs the "server" is reachable; stop it and the shop is offline
  let relay = null
  const sockets = new Set()
  const up = () => new Promise((resolve) => {
    relay = http.createServer((req, res) => {
      const out = http.request({ ...TARGET, path: req.url, method: req.method, headers: { ...req.headers, host: `${TARGET.host}:${TARGET.port}` } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
      out.on("error", () => { res.writeHead(502); res.end() })
      req.pipe(out)
    })
    relay.on("connection", (s) => { sockets.add(s); s.on("close", () => sockets.delete(s)) })
    relay.listen(PORT, resolve)
  })
  const down = () => new Promise((resolve) => { if (!relay) return resolve(); for (const s of sockets) s.destroy(); relay.close(() => { relay = null; resolve() }) })
  const get = (p) => ses.fetch(server + p).then((r) => r.json())
  const post = (p, body, headers = {}) => ses.fetch(server + p, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined })
  /** The shop's numbers the sales must move: the drawer, the day's money by method, and the shelf count of each product sold. */
  const numbers = async (items) => {
    const [drawer, day] = await Promise.all([get("/admin/kc/counter/closing"), get("/admin/kc/counter/sales")])
    const stock = {}
    for (const i of items) {
      const rows = (await get(`/admin/kc/stock?q=${encodeURIComponent(i.title)}&limit=50`)).items || []
      stock[i.variant_id] = rows.find((r) => r.variant_id === i.variant_id)?.stocked ?? null // null = stock not counted for it
    }
    return { cash_sales: drawer.cash_sales, expected: drawer.expected, by: day.by_payment, count: day.count, stock }
  }

  hooks.use({ server, mode: "counter", receiptPrinter: "", labelPrinter: "" })
  try {
    await up()

    if (phase === "sell") {
      // ---- sign in the way the admin page does, so the app holds the session a cashier would
      const login = await post("/auth/user/emailpass", { email: process.env.KC_E2E_EMAIL, password: process.env.KC_E2E_PASSWORD })
      const { token } = await login.json().catch(() => ({}))
      const sess = token ? await post("/auth/session", null, { authorization: `Bearer ${token}` }) : null
      check("signed in to the admin inside the app", sess && sess.ok, sess ? `status ${sess.status}` : `login status ${login.status}`)
      if (!(sess && sess.ok)) throw new Error("cannot sign in; set KC_E2E_EMAIL and KC_E2E_PASSWORD")

      await hooks.refreshCatalog()
      const catalog = hooks.catalog()
      check("the catalogue copy is saved on this computer", catalog?.items?.length > 0, `${catalog?.items?.length || 0} products; tax ${catalog?.tax?.on ? `${catalog.tax.name} ${catalog.tax.included ? "inside prices" : "on top"}` : "off"}`)
      // three different products, priced so the sums are not round
      const picks = catalog.items.filter((i) => i.price >= 150 && i.price % 100 !== 0).slice(0, 3)
      const before = await numbers(picks)

      hooks.open()
      await wait(5000)

      // ---- blackout
      await down()
      await hooks.tick(); await hooks.tick()
      check("the app notices the connection is gone", hooks.status().online === false)
      hooks.reload()
      await wait(3500)
      check("with no connection the counter gets the offline till", hooks.url().includes("till.html"))

      // ---- five sales, the way a cashier makes them on the offline till
      const [A, B, C] = picks.map((p) => p.variant_id)
      const plan = [
        { name: "cash, two of A, ৳15 off", items: [[A, 2]], discount: 15, payment: "cash" },
        { name: "bKash, one of B", items: [[B, 1]], discount: 0, payment: "bkash", trx: "RH" + Date.now().toString(36).toUpperCase().slice(-8) },
        { name: "card, three of C", items: [[C, 3]], discount: 0, payment: "card" },
        { name: "cash, one of A and two of B", items: [[A, 1], [B, 2]], discount: 0, payment: "cash" },
        { name: "cash, one of C, ৳40 off", items: [[C, 1]], discount: 40, payment: "cash" },
      ]
      for (const s of plan) {
        const done = await hooks.run(`(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); const $ = (id) => document.getElementById(id)
          nextCustomer(); await w(150)
          for (const [id, n] of ${JSON.stringify(s.items)}) for (let k = 0; k < n; k++) add(catalog.items.find((i) => i.variant_id === id))
          go(1); payment = ${JSON.stringify(s.payment)}; go(1)
          $("discount").value = ${JSON.stringify(s.discount ? String(s.discount) : "")}
          if (payment === "cash") $("received").value = String(sum().payable + 37)
          if (payment === "bkash") $("trx").value = ${JSON.stringify(s.trx || "")}
          draw(); const want = sum().payable; await confirm(); await w(350)
          return { want, line: $("doneLine").textContent, problem: $("problem").textContent } })()`)
        s.want = done.want
        check(`offline sale saved: ${s.name}`, !done.problem && done.line.includes("OFF-"), `${done.line}${done.problem ? " · till said: " + done.problem : ""}`)
      }
      const pending = hooks.queue().pending
      check("all five are in the file on this computer", pending.length === 5, pending.map((p) => `${p.receipt_no} ৳${p.payable}`).join(", "))
      check("each saved total is what the till showed", pending.every((p, n) => same(p.payable, plan[n].want)))
      check("the receipt numbers do not repeat", new Set(pending.map((p) => p.receipt_no)).size === 5)
      await hooks.tick()
      check("still offline: nothing was sent, nothing was lost", hooks.queue().pending.length === 5 && hooks.status().online === false)

      fs.writeFileSync(NOTES, JSON.stringify({ before, picks, sales: pending }))
      await ses.cookies.flushStore() // the sign-in has to survive closing the app
      console.log("[rehearse] the app now closes with five sales unsent")
    }

    if (phase === "sync") {
      const { before, picks, sales } = JSON.parse(fs.readFileSync(NOTES, "utf8"))
      check("after reopening the app the five sales are still in the file", hooks.queue().pending.length === 5)
      const me = await ses.fetch(server + "/admin/users/me")
      check("the sign-in survived closing the app", me.ok, `status ${me.status}`)

      // ---- the connection is back: the app's own regular check does the sending
      await hooks.tick()
      const q = hooks.queue()
      check("the app sent every sale and its waiting list is empty", q.pending.length === 0 && hooks.status().online === true, hooks.status().problem)
      const sent = sales.map((s) => q.sent.find((x) => x.receipt_no === s.receipt_no))
      check("each sale became an order", sent.every(Boolean), sent.map((x) => (x ? `KC-${x.order}` : "missing")).join(", "))
      check("five different orders, not one order five times", new Set(sent.map((x) => x?.order)).size === 5)

      // ---- what the server now holds, sale by sale
      for (const [n, s] of sales.entries()) {
        const o = await get(`/admin/kc/counter/returns?code=${s.receipt_no}`)
        const pieces = (o.items || []).reduce((t, i) => t + i.quantity, 0)
        const wantPieces = s.items.reduce((t, i) => t + i.quantity, 0)
        const ok = o.display_id === sent[n]?.order && same(o.total, s.payable) && same(o.paid, s.payable) && o.payment === s.payment && pieces === wantPieces && o.counter === true
        check(`on the server: ${s.receipt_no} is KC-${o.display_id}`, ok, `total ৳${o.total} (charged ৳${s.payable}), paid ৳${o.paid}, by ${o.payment}, ${pieces} piece${pieces === 1 ? "" : "s"}${sent[n]?.notes?.length ? " · " + sent[n].notes.join(" ") : ""}`)
      }

      // ---- the shop's numbers moved by exactly what was sold
      const after = await numbers(picks)
      const by = (m) => r2(sales.filter((s) => s.payment === m).reduce((t, s) => t + s.payable, 0))
      check("the cash drawer went up by the cash sales", same(after.cash_sales - before.cash_sales, by("cash")), `+৳${r2(after.cash_sales - before.cash_sales)} (cash sold ৳${by("cash")})`)
      for (const m of ["cash", "bkash", "card"]) check(`today's ${m} total went up by the ${m} sales`, same(after.by[m] - before.by[m], by(m)), `+৳${r2(after.by[m] - before.by[m])} (sold ৳${by(m)})`)
      check("today's count of counter sales went up by five", after.count - before.count === 5, `+${after.count - before.count}`)
      for (const p of picks) {
        const sold = sales.flatMap((s) => s.items).filter((i) => i.variant_id === p.variant_id).reduce((t, i) => t + i.quantity, 0)
        const was = before.stock[p.variant_id], now = after.stock[p.variant_id]
        // a counted product drops by what was sold; if there was not enough, it ends at zero and the sale's note says to recount
        const ok = was === null ? true : now === Math.max(0, was - sold)
        check(`stock of "${p.title.slice(0, 34)}"`, ok, was === null ? `not counted in the shop, so no number to move (sold ${sold})` : `${was} → ${now} (sold ${sold})`)
      }

      // ---- the record of it, and no doubles
      // matched by order number: the rehearsal starts from an empty app folder, so its receipt numbers repeat earlier rehearsals'
      const lines = (await get("/admin/kc/activity?limit=100")).items.filter((i) => i.kind === "sale.offline" && sent.some((x, n) => i.title === `Sale KC-${x?.order}` && i.detail.includes(sales[n].receipt_no)))
      check("the History has one line for each offline sale", lines.length === 5, `${lines.length} lines`)
      const again = await post("/admin/kc/counter/offline", { sales: sales.map((s) => ({ offline_id: s.offline_id, receipt_no: s.receipt_no, sold_at: s.sold_at, discount: s.discount || null, payment: s.payment, transaction_id: s.transaction_id || null, payable: s.payable, items: s.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity, unit_price: i.unit_price })) })) }).then((r) => r.json())
      check("sending all five again creates nothing new", again.results?.every((r, n) => r.status === "already" && r.display_id === sent[n]?.order), again.results?.map((r) => r.status).join(", "))
      const last = await numbers(picks)
      check("and the drawer and the day's totals did not move a second time", same(last.cash_sales, after.cash_sales) && last.count === after.count)
    }
  } catch (e) {
    check("the rehearsal ran to the end", false, e.message)
  } finally {
    await down().catch(() => {})
    const failed = checks.filter((ok) => !ok).length
    console.log(`[rehearse] ${phase}: ${checks.length - failed} of ${checks.length} checks held`)
    app.exit(failed ? 1 : 0)
  }
}
