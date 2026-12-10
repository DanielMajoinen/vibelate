# Pin base images by digest so rebuilds cannot silently move tags.
ARG NODE_IMAGE=node:24-alpine@sha256:d32cdf619f63fe0471182d08996dd516c6275bb5fd31ae06e55a570bd9e1ad43
# >>> module:frontend
ARG CADDY_IMAGE=caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
# <<< module:frontend

FROM ${NODE_IMAGE} AS base
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps ./apps
COPY packages ./packages
COPY tsconfig.base.json ./
RUN pnpm install --frozen-lockfile \
  && pnpm --recursive run build \
  && pnpm deploy --legacy --filter @app/api --prod /out/api \
  # >>> module:database
  && pnpm deploy --legacy --filter @app/database --prod /out/database \
  && cp -r packages/database/drizzle /out/database/drizzle \
  # <<< module:database
  && rm -rf /out/*/src /out/*/test /out/*/tsconfig*.json /out/*/*.md

FROM ${NODE_IMAGE} AS runtime
ARG REVISION=development
ENV NODE_ENV=production APP_VERSION=${REVISION}
WORKDIR /app
USER node

FROM runtime AS api
COPY --from=build --chown=node:node /out/api/ ./
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
# >>> module:database

FROM runtime AS migrator
COPY --from=build --chown=node:node /out/database/ ./
CMD ["node", "dist/migrate.js"]
# <<< module:database
# >>> module:frontend

FROM ${CADDY_IMAGE} AS web
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/"]
# <<< module:frontend
