FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN corepack enable && pnpm install --frozen-lockfile

COPY . .
RUN pnpm check
RUN pnpm build
RUN node --input-type=module -e "import {build} from 'esbuild'; await build({entryPoints:['scripts/migrate.ts'],outfile:'dist/migrate.js',platform:'node',packages:'external',bundle:true,format:'esm'});"

FROM node:22-bookworm-slim AS production-dependencies

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN corepack enable && pnpm install --prod --frozen-lockfile

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/package.json ./
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/shared ./shared
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -rf /opt/yarn-* \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/pnpm /usr/local/bin/pnpx \
    && mkdir -p /app/uploads /app/.localvoice-private/salesforce \
    && chown -R node:node /app/uploads /app/.localvoice-private

EXPOSE 3000
USER node

CMD ["node", "dist/index.js"]

# Compatibility target: migrations are compiled; no dev dependencies are shipped.
FROM runtime AS staging
