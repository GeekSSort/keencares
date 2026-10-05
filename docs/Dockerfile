# Builds the docs site and serves it behind one username and password.
# The build context is the repo root, because the site reads README.md and other files outside docs/;
# Dockerfile.dockerignore keeps that context to the few files it needs.
FROM node:22-alpine AS build
WORKDIR /repo/docs
COPY docs/package.json docs/package-lock.json ./
RUN npm ci
COPY . /repo
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /repo/docs/.vitepress/dist /srv
COPY docs/Caddyfile /etc/caddy/Caddyfile
# Caddy wants the password hashed. Hashing it at start lets .env hold the plain one. No password, no site.
CMD ["sh", "-c", ": \"${DOCS_PASSWORD:?Set DOCS_PASSWORD in .env}\" && export DOCS_HASH=\"$(caddy hash-password --plaintext \"$DOCS_PASSWORD\")\" && exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]
