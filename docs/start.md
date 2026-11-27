# Start here

Everything about the live KeenCares shop in one place: where it is, how to get in, and where to read more. When the domain is connected, **only the address column on this page changes**.

## The links

| What | Address today | For |
|---|---|---|
| **Shop** | <http://13.140.141.131:3040> | customers |
| **Admin login** | <http://13.140.141.131:4040/app/login> | you and staff |
| **API documentation** (try the API) | <http://13.140.141.131:4040/docs> | app developers |
| **API reference** (read it here) | <a href="/api/index.html" target="_blank">API reference</a> | app developers |
| **This manual** | <http://13.140.141.131:5040> | your team |
| **Server panel** | <https://my.contabo.com> (VPS vmi3352645) | you |
| **Code and updates** | <https://github.com/GeekSSort/keencares> | developers |

The API address (`:4040`) has no page at its root: "Cannot GET /" is normal. Use `/app/login` for the admin and `/docs` for the API documentation.

### When the domain is connected

| Name | What it will be |
|---|---|
| `YOURDOMAIN.com` | the shop |
| `admin.YOURDOMAIN.com` | the admin login |
| `api.YOURDOMAIN.com` | the API documentation, and the base address the mobile apps use |
| `docs.YOURDOMAIN.com` | this manual |

## Logins

- **Admin:** `admin@keencares.com` and the password you set. A forgotten password is reset from your Mac with the command on the [troubleshooting page](/guide/troubleshooting); it prints a new random password and changes nothing else.
- **This manual:** the user and password are `DOCS_USER` and `DOCS_PASSWORD` in the server's `.env`.
- **Customers:** they register and sign in on the shop's Account page with an email and a password. There is no automatic reset yet, because no SMS or e-mail provider is set up; they are told to call or WhatsApp the shop.
- **Staff and the till:** invite them in the admin (Settings, Users). Give a till-only login the "cashier" role.

No passwords are written in this manual.

## Where to read next

| I am... | Read |
|---|---|
| the owner or staff | [What the shop does](/solution/) for the daily work: orders, the counter, stock, money, customers |
| running the server | [Operations](/guide/operations), [the server](/guide/contabo), [backups](/guide/backups), [if something breaks](/guide/troubleshooting) |
| building the mobile apps | the <a href="/api/index.html" target="_blank">API reference</a> and the live <a href="http://13.140.141.131:4040/docs" target="_blank">Swagger page</a> |
| a developer on the shop | [Architecture](/guide/architecture), [conventions](/dev/conventions), [tests](/dev/testing) |

## How an update goes live

1. A change is made on a branch and a **pull request** is opened on GitHub.
2. GitHub checks it (backend, storefront, deploy files): about 2 minutes.
3. **Merging to `main` deploys straight to the server**, in 10 to 20 minutes. It rolls back on its own if the shop does not start, and a database copy is saved first.

Watch a deploy on [GitHub Actions](https://github.com/GeekSSort/keencares/actions). The slow "money-flows" test now runs only when started by hand.

## Still to do

1. **Swap on the server** (the server shares its memory with other apps and has no swap, so it can run out).
2. **Connect the domain** and HTTPS. Card and bKash payments, courier webhooks and the installable app only work on HTTPS.
3. **Keys** for bKash, SSLCommerz, Steadfast, Pathao and CarryBee: they have never run with real keys.
4. **An SMS or e-mail provider**, so customers can reset passwords and get order messages.
5. **Memory limits** for the shop's containers, and building the images off the server.
