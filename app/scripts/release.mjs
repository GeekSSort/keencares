// Builds the signed KeenCares APK for the live shop: npm run apk:release
// The addresses are fixed here because .env.local points at this computer and Expo would put those into the app. The live shop's
// publishable key comes from .env.production.local (not committed): EXPO_PUBLIC_MEDUSA_KEY=pk_... On GitHub it is a secret.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const API = 'https://api.keencares.com'
const SITE = 'https://keencares.com'
const stop = (why) => { console.error(`\nStopped: ${why}\n`); process.exit(1) }

const file = join(app, '.env.production.local')
const key = existsSync(file) ? readFileSync(file, 'utf8').match(/^EXPO_PUBLIC_MEDUSA_KEY=["']?(pk_\w+)/m)?.[1] : process.env.CI && process.env.EXPO_PUBLIC_MEDUSA_KEY
if (!key) stop('put EXPO_PUBLIC_MEDUSA_KEY=pk_... (live admin > Settings > Publishable API keys) in app/.env.production.local')

const res = await fetch(`${API}/store/products?limit=1&fields=id`, { headers: { 'x-publishable-api-key': key }, signal: AbortSignal.timeout(20_000) })
  .catch((e) => stop(`${API} did not answer (${e.message})`))
const body = await res.json().catch(() => ({}))
if (!res.ok) stop(`the live shop refused this publishable key (${res.status}): ${body.message || 'no reason given'}`)
// a key with no sales channel, or the wrong one, would build an app with an empty shop
if (!body.products?.length) stop('this key sees no products: give it the website\'s sales channel (live admin > Settings > Publishable API keys)')

const run = (cmd, cwd = app) => execSync(cmd, {
  cwd,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_MEDUSA_URL: API, EXPO_PUBLIC_MEDUSA_KEY: key, EXPO_PUBLIC_SITE_URL: SITE, EXPO_PUBLIC_IMAGE_OPT_URL: SITE },
})
run('npx expo prebuild -p android --no-install')
// a bundle Metro kept from a local build would still hold this computer's address, so make it again
run('./gradlew :app:createBundleReleaseJsAndAssets --rerun assembleRelease', join(app, 'android'))

const out = join(app, 'android/app/build/outputs/apk/release')
if (!existsSync(join(out, 'app-release.apk'))) stop('the APK is not signed: make the keys first (bash tools/android-keys.sh)')
console.log(`\nSigned APK for the live shop: ${join(out, 'app-release.apk')}`)
