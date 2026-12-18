FROM node:26-bookworm-slim AS patched-node
# Pick up Debian fixes published between Node image rebuilds.
RUN apt-get update -o APT::Update::Error-Mode=any \
    && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

FROM patched-node AS workspace
WORKDIR /app
RUN npm install --global pnpm@12.29.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM workspace AS build
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --store-dir=/pnpm/store --frozen-lockfile --ignore-scripts
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
RUN pnpm -F @my-wedding-invitation/shared build

FROM build AS web-build
COPY apps/web apps/web
RUN pnpm -F @my-wedding-invitation/web build

FROM build AS api-build
COPY apps/api apps/api
RUN pnpm -F @my-wedding-invitation/api build

# Preserve pnpm's workspace symlinks without shipping the build toolchain.
FROM workspace AS api-deps
RUN --mount=type=cache,target=/pnpm/store \
    pnpm --filter @my-wedding-invitation/api... install --prod --store-dir=/pnpm/store --frozen-lockfile --ignore-scripts

FROM patched-node AS api
# The API, migration and admin commands run with node directly.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ENV NODE_ENV=production
WORKDIR /app
COPY --from=api-deps /app/ ./
COPY --from=api-build /app/packages/shared/dist packages/shared/dist
WORKDIR /app/apps/api
COPY --from=api-build /app/apps/api/dist dist
COPY apps/api/migrations migrations
COPY apps/api/admin/grants.sql docker/production/api-grants.sql docker/production/grant.mjs admin/
USER node
CMD ["node", "dist/index.js"]

FROM postgres:19-trixie AS db
# CVE-2026-150246. Keep PostgreSQL itself at the upstream image version.
RUN apt-get update -o APT::Update::Error-Mode=any \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --only-upgrade --no-install-recommends login.defs passwd \
    && rm -rf /var/lib/apt/lists/*
COPY --chmod=644 docker/production/provision.sh docker/production/roles.sql /

FROM caddy:2-alpine AS web
RUN apk upgrade --no-cache && apk add --no-cache curl
COPY docker/production/web.sh /web.sh
CMD ["sh", "/web.sh", "serve"]
COPY --from=web-build /app/apps/web/dist /srv
COPY docker/production/Caddyfile /etc/caddy/Caddyfile
