# Mock gateways (local testing only)

A tiny HTTP server on **http://localhost:4010** that imitates SSLCommerz, bKash, Steadfast, Pathao, CarryBee and BulkSMSBD,
so payments, courier booking and SMS can be tested end-to-end without real accounts.

```bash
node tools/mock-gateways/server.js
```

Point the backend at it in `backend/.env`, then restart the backend and run `yarn sync-settings`:

```
SSLCOMMERZ_STORE_ID=teststore
SSLCOMMERZ_STORE_PASSWORD=testpass
SSLCOMMERZ_BASE_URL=http://localhost:4010/ssl
BKASH_APP_KEY=k
BKASH_APP_SECRET=s
BKASH_USERNAME=u
BKASH_PASSWORD=p
BKASH_BASE_URL=http://localhost:4010/bkash
SMS_API_KEY=smskey
SMS_SENDER_ID=8809600000000
SMS_BASE_URL=http://localhost:4010/sms
STEADFAST_API_KEY=sf_test
STEADFAST_SECRET_KEY=sf_secret
STEADFAST_BASE_URL=http://localhost:4010/steadfast
PATHAO_CLIENT_ID=pt_id
PATHAO_CLIENT_SECRET=pt_secret
PATHAO_USERNAME=test@keencares.com
PATHAO_PASSWORD=test
PATHAO_STORE_ID=1234
PATHAO_BASE_URL=http://localhost:4010/pathao
CARRYBEE_CLIENT_ID=cb_id
CARRYBEE_CLIENT_SECRET=cb_secret
CARRYBEE_CLIENT_CONTEXT=cb_context
CARRYBEE_STORE_ID=cb_store
CARRYBEE_WEBHOOK_SECRET=cb_hook
CARRYBEE_WEBHOOK_REPLY=cb_reply
CARRYBEE_BASE_URL=http://localhost:4010/carrybee
```

| Helper | Use |
|---|---|
| `GET /_log?path=sms` | Everything the backend sent (filter by path) — e.g. the SMS texts |
| `GET /_set/steadfast/:consignment_id/delivered` | Pretend a Steadfast parcel was delivered (then "Check status now" in the admin) |
| `GET /_set/pathao/:consignment_id/Delivered` | Same for Pathao |
| `GET /_set/carrybee/:consignment_id/Delivered` | Same for CarryBee (a new parcel says `Pending`, a word the shop does not know) |
| `GET /_reset` | Clear the log |

Never use these values in production.
