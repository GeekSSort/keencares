# ---------- build ----------
FROM node:22-slim AS build
WORKDIR /app
# NEXT_PUBLIC_* values are baked into the JS bundle at build time
ARG MEDUSA_BACKEND_URL
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_DEFAULT_REGION=bd
ARG NEXT_PUBLIC_STRIPE_KEY=
ARG MEDUSA_IMAGE_HOSTNAME=
ARG NEXT_PUBLIC_API_URL=
ARG NEXT_PUBLIC_ALLOW_INDEXING=false
ARG NEXT_PUBLIC_ADMIN_URL=
ARG MEDUSA_IMAGE_PROTOCOL=https
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=
ARG NEXT_PUBLIC_SUPPORT_PHONE=
ARG NEXT_PUBLIC_FREE_DELIVERY_OVER=0
ARG NEXT_PUBLIC_INSIDE_DHAKA_FEE=70
ARG NEXT_PUBLIC_OUTSIDE_DHAKA_FEE=130
# business details for the footer / contact / policy pages (empty = defaults in src/lib/site.ts)
ARG NEXT_PUBLIC_STORE_PHONE=
ARG NEXT_PUBLIC_STORE_PHONE_DISPLAY=
ARG NEXT_PUBLIC_PHONE_LOGIN=
ARG NEXT_PUBLIC_STORE_ALT_PHONE=
ARG NEXT_PUBLIC_STORE_ALT_PHONE_DISPLAY=
ARG NEXT_PUBLIC_STORE_EMAIL=
ARG NEXT_PUBLIC_STORE_ADDRESS=
ARG NEXT_PUBLIC_STORE_HOURS=
ARG NEXT_PUBLIC_STORE_MAP_URL=
ARG NEXT_PUBLIC_FACEBOOK_URL=
ARG NEXT_PUBLIC_INSTAGRAM_URL=
ARG NEXT_PUBLIC_TRADE_LICENSE=
ARG NEXT_PUBLIC_BIN=
ARG NEXT_PUBLIC_DBID=
ENV MEDUSA_BACKEND_URL=$MEDUSA_BACKEND_URL \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_DEFAULT_REGION=$NEXT_PUBLIC_DEFAULT_REGION \
    NEXT_PUBLIC_STRIPE_KEY=$NEXT_PUBLIC_STRIPE_KEY \
    MEDUSA_IMAGE_HOSTNAME=$MEDUSA_IMAGE_HOSTNAME \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_ALLOW_INDEXING=$NEXT_PUBLIC_ALLOW_INDEXING \
    NEXT_PUBLIC_ADMIN_URL=$NEXT_PUBLIC_ADMIN_URL \
    MEDUSA_IMAGE_PROTOCOL=$MEDUSA_IMAGE_PROTOCOL \
    NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER \
    NEXT_PUBLIC_SUPPORT_PHONE=$NEXT_PUBLIC_SUPPORT_PHONE \
    NEXT_PUBLIC_FREE_DELIVERY_OVER=$NEXT_PUBLIC_FREE_DELIVERY_OVER \
    NEXT_PUBLIC_INSIDE_DHAKA_FEE=$NEXT_PUBLIC_INSIDE_DHAKA_FEE \
    NEXT_PUBLIC_OUTSIDE_DHAKA_FEE=$NEXT_PUBLIC_OUTSIDE_DHAKA_FEE \
    NEXT_PUBLIC_STORE_PHONE=$NEXT_PUBLIC_STORE_PHONE \
    NEXT_PUBLIC_STORE_PHONE_DISPLAY=$NEXT_PUBLIC_STORE_PHONE_DISPLAY \
    NEXT_PUBLIC_PHONE_LOGIN=$NEXT_PUBLIC_PHONE_LOGIN \
    NEXT_PUBLIC_STORE_ALT_PHONE=$NEXT_PUBLIC_STORE_ALT_PHONE \
    NEXT_PUBLIC_STORE_ALT_PHONE_DISPLAY=$NEXT_PUBLIC_STORE_ALT_PHONE_DISPLAY \
    NEXT_PUBLIC_STORE_EMAIL=$NEXT_PUBLIC_STORE_EMAIL \
    NEXT_PUBLIC_STORE_ADDRESS=$NEXT_PUBLIC_STORE_ADDRESS \
    NEXT_PUBLIC_STORE_HOURS=$NEXT_PUBLIC_STORE_HOURS \
    NEXT_PUBLIC_STORE_MAP_URL=$NEXT_PUBLIC_STORE_MAP_URL \
    NEXT_PUBLIC_FACEBOOK_URL=$NEXT_PUBLIC_FACEBOOK_URL \
    NEXT_PUBLIC_INSTAGRAM_URL=$NEXT_PUBLIC_INSTAGRAM_URL \
    NEXT_PUBLIC_TRADE_LICENSE=$NEXT_PUBLIC_TRADE_LICENSE \
    NEXT_PUBLIC_BIN=$NEXT_PUBLIC_BIN \
    NEXT_PUBLIC_DBID=$NEXT_PUBLIC_DBID \
    NEXT_TELEMETRY_DISABLED=1
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn
# the package downloads are kept between builds (a BuildKit cache mount, not part of the image)
RUN --mount=type=cache,id=kc-storefront-yarn,target=/app/.yarn/cache node .yarn/releases/yarn-4.12.0.cjs install --immutable
COPY . .
# the build fetches regions/products from the backend, so the backend must be running
# The key behind every server action's id ("Add to bag", the checkout steps). Unset, Next makes a new random one on each build
# (inside Docker it keeps none between builds), so every id changes with every deploy and a page opened before the deploy (an
# open tab, Cloudflare's stale copy) fails on its first action. One fixed value per stack, set in Dokploy's environment
# (deploy/DOKPLOY.md). A secret: never commit it. Declared here, not at the top, so it never invalidates the install step.
ARG NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=
# .next/cache is Next's own build cache (compiled modules): kept between builds, so a small change recompiles only what moved
RUN --mount=type=cache,id=kc-storefront-next,target=/app/.next/cache \
    { [ -n "$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY" ] || echo "WARNING: NEXT_SERVER_ACTIONS_ENCRYPTION_KEY is not set: pages opened before this deploy will fail on Add to bag (see deploy/DOKPLOY.md)"; } \
    && node .yarn/releases/yarn-4.12.0.cjs build

# ---------- run ----------
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
EXPOSE 8000
# /robots.txt is a static route, so this checks the Next server is alive without depending on the backend
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
