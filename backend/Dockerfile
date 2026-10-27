# ---------- build ----------
FROM node:22-slim AS build
WORKDIR /app
# Baked into the admin dashboard at build time
ARG MEDUSA_BACKEND_URL=http://localhost:9000
ENV MEDUSA_BACKEND_URL=$MEDUSA_BACKEND_URL
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn
RUN node .yarn/releases/yarn-4.12.0.cjs install --immutable
COPY . .
RUN node .yarn/releases/yarn-4.12.0.cjs build

# ---------- run ----------
FROM node:22-slim
WORKDIR /server
ENV NODE_ENV=production
COPY --from=build /app/.medusa/server ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
# uploaded product images live here (mounted as a volume)
RUN mkdir -p static
EXPOSE 9000
# used by Dokploy/compose for zero-downtime deploys; start-period covers the migrations below
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:9000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# run pending DB migrations on every start, then start the server (+ admin at /app)
CMD ["sh", "-c", "npx medusa db:migrate --execute-safe-links --execute-safe-search && npx medusa start"]
