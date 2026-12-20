import { loadEnv, defineConfig } from "@medusajs/framework/utils"
import { flag, realBaseUrl } from "./src/lib/flags"
import { PRIVATE_UPLOAD_DIR } from "./src/lib/private-files"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

// In production, refuse to start on a missing or placeholder secret. COOKIE_SECRET also encrypts the
// saved courier keys, so a deploy that copied .env.template verbatim ("supersecret") would be trivially
// forgeable. Dev keeps Medusa's own permissive defaults.
if (process.env.NODE_ENV === "production") {
  for (const key of ["JWT_SECRET", "COOKIE_SECRET"]) {
    const v = process.env[key]
    // the placeholders of backend/.env.template and .env.example, and anything too short to be a real secret
    if (!v || v.length < 16 || /^(supersecret|change-?me|secret)$/i.test(v)) throw new Error(`${key} must be set to a strong, unique value in production (not the .env.template placeholder).`)
  }
}

const REDIS_URL = process.env.REDIS_URL
const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

/**
 * KeenCares admin branding: green theme, logo, favicon and tab title.
 * Only runs while the admin is being built/served (never at API runtime).
 */
function keencaresAdminTheme() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { readFileSync } = require("fs") as typeof import("fs")
  const dir = require("path").join(process.cwd(), "src", "admin", "theme")
  const logo = "data:image/svg+xml;base64," + readFileSync(`${dir}/logo.svg`).toString("base64")
  // KeenCares mark (same as the shop's favicon)
  const icon = "data:image/png;base64," + readFileSync(`${dir}/favicon-64.png`).toString("base64")
  return {
    name: "keencares-admin-theme",
    transformIndexHtml(html: string) {
      const css = readFileSync(`${dir}/keencares.css`, "utf8") // re-read so edits show on reload
      const shell = readFileSync(`${dir}/mobile-shell.js`, "utf8") // phone tab bar, see the file
      const menu = readFileSync(`${dir}/side-menu.js`, "utf8") // the short left menu on a computer
      return html
        .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icon}" />`)
        .replace(
          "</head>",
          `<style id="kc-theme">${css}</style>
<script id="kc-mobile-shell">${shell}</script>
<script id="kc-side-menu">${menu}</script>
<script>window.__KC_LOGO__=${JSON.stringify(logo)};window.__KC_SHOP_URL__=${JSON.stringify(process.env.STOREFRONT_URL || "")};
new MutationObserver(function(){var t=document.title;if(t.indexOf("Medusa")>-1)document.title=t.replace(/Welcome to Medusa/g,"Sign in").replace(/Medusa/g,"KeenCares Admin")}).observe(document.querySelector("title")||document.head,{subtree:true,childList:true,characterData:true});
document.title="KeenCares Admin";
/* Cashier logins see only the till. This only tidies the screen; the server refuses everything else (lib/roles.ts). */
/* After signing in (or opening /app) Medusa lands on its English order list; the shop's first screen is the Dashboard. The move is caught
   the moment Medusa's router makes it and turned into an in-app one (history + popstate, which the router follows), never a page reload:
   checking every 0.7 s and reloading started the whole admin twice and showed the order list in between. */
(function(){var arriving=/^\\/app(\\/login)?\\/?$/.test(location.pathname);
function home(){var p=location.pathname;if(p.indexOf("/login")>-1){arriving=true;return}if(!arriving)return;
if(/^\\/app\\/orders\\/?$/.test(p)){arriving=false;history.replaceState(history.state,"","/app/dashboard");window.dispatchEvent(new PopStateEvent("popstate",{state:history.state}))}else if(!/^\\/app\\/?$/.test(p))arriving=false}
["pushState","replaceState"].forEach(function(k){var o=history[k];history[k]=function(){var r=o.apply(this,arguments);setTimeout(home,0);return r}});
window.__KC_HOME__=home})();
(function(){var role=null,busy=false;setInterval(function(){var p=location.pathname;
if(window.__KC_HOME__)window.__KC_HOME__();
if(p.indexOf("/login")>-1||p.indexOf("/invite")>-1||p.indexOf("/reset-password")>-1){role=null;document.documentElement.classList.remove("kc-cashier");return}
if(role===null&&!busy){busy=true;fetch("/admin/users/me",{credentials:"include"}).then(function(r){return r.ok?r.json():null}).then(function(d){busy=false;if(d&&d.user){role=d.user.metadata&&d.user.metadata.kc_role==="cashier"?"cashier":"owner";document.documentElement.classList.toggle("kc-cashier",role==="cashier")}}).catch(function(){busy=false})}
if(role==="cashier"&&p.indexOf("/app/counter")!==0)location.replace("/app/counter")},700)})();</script></head>`
        )
    },
  }
}

// Redis-backed modules are only switched on when REDIS_URL is set.
// Locally you can run without Redis (in-memory fallbacks); on the VPS, Redis is used.
const redisModules = REDIS_URL
  ? [
      { resolve: "@medusajs/medusa/cache-redis", options: { redisUrl: REDIS_URL } },
      { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl: REDIS_URL } },
      {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: { redis: { redisUrl: REDIS_URL } },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/locking-redis",
              id: "locking-redis",
              is_default: true,
              options: { redisUrl: REDIS_URL },
            },
          ],
        },
      },
    ]
  : []

const env = (k: string) => process.env[k] || ""
const bool = (k: string) => flag(k, env(k))

// Online payments switch on when their keys are present (cash on delivery is always on)
const paymentProviders = [
  ...(env("SSLCOMMERZ_STORE_ID")
    ? [{
        resolve: "./src/modules/sslcommerz",
        id: "sslcommerz",
        options: {
          store_id: env("SSLCOMMERZ_STORE_ID"),
          store_passwd: env("SSLCOMMERZ_STORE_PASSWORD"),
          live: bool("SSLCOMMERZ_LIVE"),
          base_url: realBaseUrl("SSLCOMMERZ_BASE_URL", env("SSLCOMMERZ_BASE_URL")),
        },
      }]
    : []),
  ...(env("BKASH_APP_KEY")
    ? [{
        resolve: "./src/modules/bkash",
        id: "bkash",
        options: {
          app_key: env("BKASH_APP_KEY"),
          app_secret: env("BKASH_APP_SECRET"),
          username: env("BKASH_USERNAME"),
          password: env("BKASH_PASSWORD"),
          live: bool("BKASH_LIVE"),
          base_url: realBaseUrl("BKASH_BASE_URL", env("BKASH_BASE_URL")),
        },
      }]
    : []),
]

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: REDIS_URL,
    // "shared" = one process serves the API and runs background jobs.
    // Cheapest setup: a single container on a small VPS.
    workerMode: (process.env.MEDUSA_WORKER_MODE as "shared" | "worker" | "server") || "shared",
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      // no fallback: Medusa refuses to start in production without these (and uses a dev default otherwise)
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
    // Served over plain http (an IP and port, no certificate): browsers drop a Secure cookie there,
    // so the admin could never stay signed in.
    ...(BACKEND_URL.startsWith("http://") ? { cookieOptions: { secure: false } } : {}),
  },
  admin: {
    // Admin dashboard is served by the backend at /app
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: BACKEND_URL,
    // ADMIN_SOURCEMAP=1 writes source maps next to the admin files, to see what is in the big bundle (tools/admin-weight.py); off in production
    vite: () => ({ plugins: [keencaresAdminTheme()], ...(process.env.ADMIN_SOURCEMAP === "1" ? { build: { sourcemap: true } } : {}) }),
  },
  modules: [
    ...redisModules,
    // KeenCares blog (posts managed in Admin > Blog)
    { resolve: "./src/modules/blog" },
    // Reviews, stock alerts, support tickets, login codes, popups
    { resolve: "./src/modules/kc" },
    // Live analytics / activity map
    { resolve: "./src/modules/analytics" },
    {
      resolve: "@medusajs/medusa/payment",
      options: { providers: paymentProviders },
    },
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          // The admin's own bell: Medusa's exports report back here. Naming providers replaces Medusa's default list, so without
          // this line every Export button in the admin fails and says nothing.
          {
            resolve: "@medusajs/medusa/notification-local",
            id: "local",
            options: { name: "Local Notification Provider", channels: ["feed"] },
          },
          // SMS gateway: "bulksmsbd" (default) or "alpha" (Alpha SMS, sms.net.bd). Logs only until SMS_API_KEY is set.
          {
            resolve: "./src/modules/sms",
            id: "sms",
            options: {
              channels: ["sms"],
              provider: env("SMS_PROVIDER") || undefined,
              api_key: env("SMS_API_KEY"),
              sender_id: env("SMS_SENDER_ID"),
              base_url: realBaseUrl("SMS_BASE_URL", env("SMS_BASE_URL")),
            },
          },
          // E-mail over SMTP (logs only until SMTP_HOST is set)
          {
            resolve: "./src/modules/email",
            id: "email",
            options: {
              channels: ["email"],
              host: env("SMTP_HOST"),
              port: Number(env("SMTP_PORT") || 587),
              secure: flag("SMTP_SECURE", env("SMTP_SECURE")),
              user: env("SMTP_USER"),
              pass: env("SMTP_PASS"),
              from: env("EMAIL_FROM") || "KeenCares <no-reply@keencares.com>",
              reply_to: env("EMAIL_REPLY_TO"),
            },
          },
        ],
      },
    },
    {
      // Product images are stored on the VPS disk (./static, mounted as a Docker volume).
      // Swap for S3 / Cloudflare R2 later if you outgrow the disk.
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              upload_dir: "static",
              // exports hold customers' details: kept out of the public folder, handed out by src/api/static/[key]
              private_upload_dir: PRIVATE_UPLOAD_DIR,
              backend_url: `${BACKEND_URL}/static`,
            },
          },
        ],
      },
    },
  ],
})
