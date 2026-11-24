# Builds the docs site and serves it behind one username and password.
# The build context is the repo root, because the site reads README.md and other files outside docs/;
# Dockerfile.dockerignore keeps that context to the few files it needs.
FROM node:22-alpine AS build
WORKDIR /repo/docs
COPY docs/package.json docs/package-lock.json ./
RUN --mount=type=cache,id=kc-docs-npm,target=/root/.npm npm ci
COPY . /repo
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /repo/docs/.vitepress/dist /srv
# the sign-in page lives outside /srv, with its own copies of the logo and the two typefaces
COPY docs/login /login
COPY docs/public/logo.svg docs/public/logo-dark.svg docs/public/icon.svg /login/
COPY --from=build \
  /repo/docs/node_modules/@fontsource-variable/anek-bangla/files/anek-bangla-latin-wdth-normal.woff2 \
  /repo/docs/node_modules/@fontsource/hind-siliguri/files/hind-siliguri-latin-400-normal.woff2 \
  /repo/docs/node_modules/@fontsource/hind-siliguri/files/hind-siliguri-latin-600-normal.woff2 \
  /login/fonts/
COPY docs/Caddyfile /etc/caddy/Caddyfile
COPY docs/start.sh /start.sh
CMD ["/start.sh"]
