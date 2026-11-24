# ---------- build ----------
FROM node:22-slim AS build
WORKDIR /app
# Baked into the admin dashboard at build time
ARG MEDUSA_BACKEND_URL=http://localhost:9000
ENV MEDUSA_BACKEND_URL=$MEDUSA_BACKEND_URL
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn
# the package downloads are kept between builds (a BuildKit cache mount, not part of the image), so a changed lockfile re-downloads only
# what is new instead of everything
RUN --mount=type=cache,id=kc-backend-yarn,target=/app/.yarn/cache node .yarn/releases/yarn-4.12.0.cjs install --immutable
COPY . .
RUN node .yarn/releases/yarn-4.12.0.cjs build

# ---------- run ----------
FROM node:22-slim
WORKDIR /server
ENV NODE_ENV=production
# The production dependencies are installed from package.json alone, BEFORE the built code is copied in: package.json only changes when a
# dependency does, so this layer (it took over 4 minutes) is reused on almost every deploy instead of running again after each code change.
COPY --from=build /app/.medusa/server/package.json ./package.json
RUN --mount=type=cache,id=kc-backend-npm,target=/root/.npm npm install --omit=dev --no-audit --no-fund
COPY --from=build /app/.medusa/server ./
# uploaded product images live here (mounted as a volume)
RUN mkdir -p static
EXPOSE 9000
# used by Dokploy/compose for zero-downtime deploys; start-period covers the migrations below
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:9000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# run pending DB migrations on every start, then start the server (+ admin at /app)
CMD ["sh", "-c", "npx medusa db:migrate --execute-safe-links --execute-safe-search && npx medusa start"]
