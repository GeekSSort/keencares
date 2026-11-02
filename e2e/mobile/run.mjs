import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { isIP } from 'node:net'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const testRoot = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(testRoot, '../../app')
const localMaestro = path.join(testRoot, '.tools/maestro-2.11.0/bin/maestro')
const maestro = process.env.MAESTRO_BIN || (fs.existsSync(localMaestro) ? localMaestro : 'maestro')
process.chdir(root)
for (const file of [path.join(testRoot, '.env.local'), '.env.development.local', '.env.local']) {
  if (!fs.existsSync(file)) continue
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
}
const platform = process.argv[2]
if (!['android', 'ios'].includes(platform)) throw new Error('Choose android or ios.')
const run = (cmd, args) => {
  const p = spawnSync(cmd, args, { encoding: 'utf8' })
  if (p.error || p.status !== 0) throw new Error(p.error?.message || p.stderr || `${cmd} failed`)
  return p.stdout
}
let device = process.env.MAESTRO_DEVICE
if (!device) {
  const devices = platform === 'android'
    ? run('adb', ['devices']).split('\n').filter((s) => /^emulator-\d+\s+(device|offline)$/.test(s.trim())).map((s) => s.split(/\s+/)[0])
    : Object.values(JSON.parse(run('xcrun', ['simctl', 'list', 'devices', 'booted', '--json'])).devices).flat().filter((d) => d.state === 'Booted' && /iPhone|iPad/.test(d.name)).map((d) => d.udid)
  if (devices.length !== 1) throw new Error('Boot one test device, or set MAESTRO_DEVICE to its ID.')
  device = devices[0]
}
if (platform === 'android') {
  const deadline = Date.now() + 120_000
  let booted = false
  while (Date.now() < deadline) {
    const state = spawnSync('adb', ['-s', device, 'shell', 'getprop', 'sys.boot_completed'], { encoding: 'utf8', timeout: 10_000 })
    if (state.status === 0 && state.stdout.trim() === '1') { booted = true; break }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  if (!booted) throw new Error(`Android device ${device} did not finish booting within 120 seconds.`)
  for (const port of [8081, 9000]) run('adb', ['-s', device, 'reverse', `tcp:${port}`, `tcp:${port}`])
}
const base = process.env.EXPO_PUBLIC_MEDUSA_URL?.replace(/\/$/, '')
const key = process.env.EXPO_PUBLIC_MEDUSA_KEY
if (!base || !key) throw new Error('Configure EXPO_PUBLIC_MEDUSA_URL and EXPO_PUBLIC_MEDUSA_KEY in .env.local.')
const headers = { 'content-type': 'application/json', 'x-publishable-api-key': key }
const api = async (route, body, token) => {
  const r = await fetch(base + route, { method: body ? 'POST' : 'GET', headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await r.json()
  if (!r.ok) throw new Error(`${route}: ${data.message || r.status}`)
  return data
}
const email = process.env.E2E_EMAIL
const password = process.env.E2E_PASSWORD
if (!email || !password) throw new Error('Set E2E_EMAIL and E2E_PASSWORD in e2e/mobile/.env.local (a dedicated local customer).')
const { token } = await api('/auth/customer/emailpass', { email, password })
const { customer } = await api('/store/customers/me', undefined, token)
const name = [customer.first_name, customer.last_name].filter(Boolean).join(' ')
if (!name) throw new Error('The test customer needs a name for the signed-in assertion.')
const flows = ['01-smoke.yaml', '02-login.yaml'].map((f) => path.join(testRoot, 'flows', f))
const metro = process.env.METRO_URL || 'http://localhost:8081'
const variables = {
  LOGIN_EMAIL: email, LOGIN_PASSWORD: password, LOGIN_NAME: name,
  DEV_LINK: `com.keencares.shop://expo-development-client/?url=${encodeURIComponent(metro)}`,
}
if (process.env.E2E_MOCKS === '1') {
  const host = new URL(base).hostname
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host) || (isIP(host) === 4 && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))
  if (!local) throw new Error('Checkout tests require a local backend with mock notifications.')
  const { regions } = await api('/store/regions')
  const region = regions.find((r) => r.countries?.some((c) => c.iso_2 === 'bd'))
  if (!region) throw new Error('The local database needs a Bangladesh region.')
  const q = new URLSearchParams({ region_id: region.id, limit: '100', fields: 'handle,+metadata,*variants.calculated_price,+variants.inventory_quantity' })
  const { products } = await api(`/store/products?${q}`)
  const product = products.find((p) => !p.metadata?.kc_restricted && p.variants?.length === 1 && p.variants[0].calculated_price?.calculated_amount > 0 && (!p.variants[0].manage_inventory || p.variants[0].allow_backorder || p.variants[0].inventory_quantity > 0))
  if (!product) throw new Error('No unrestricted in-stock, single-variant product is available for the checkout fixture.')
  variables.PRODUCT_HANDLE = product.handle
  variables.ORDER_PHONE = `017${crypto.randomInt(0, 100_000_000).toString().padStart(8, '0')}`
  flows.push(path.join(testRoot, 'flows/03-checkout.yaml'))
} else {
  console.log('Skipping COD checkout: start the backend with mocks and set E2E_MOCKS=1 to enable it.')
}
const output = path.join(testRoot, 'reports', platform, new Date().toISOString().replace(/[:.]/g, '-'))
if (process.argv[3]) {
  const selected = flows.find((flow) => path.basename(flow) === process.argv[3])
  if (!selected) throw new Error('Choose an enabled flow filename, such as 03-checkout.yaml (checkout requires E2E_MOCKS=1).')
  flows.splice(0, flows.length, selected)
}
fs.mkdirSync(output, { recursive: true })
const args = ['test', '--platform', platform, '--device', device, '--format', 'HTML-DETAILED', '--output', path.join(output, 'report.html'), '--test-output-dir', output, '--debug-output', path.join(output, 'debug')]
for (const [k, v] of Object.entries(variables)) args.push('-e', `${k}=${v}`)
console.log(`Running ${flows.length} Maestro flows on ${platform} (${device}). Reports: ${output}`)
const result = spawnSync(maestro, [...args, ...flows], {
  stdio: 'inherit',
  env: { ...process.env, MAESTRO_DRIVER_STARTUP_TIMEOUT: process.env.MAESTRO_DRIVER_STARTUP_TIMEOUT || '120000', MAESTRO_CLI_NO_ANALYTICS: 'true' },
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
