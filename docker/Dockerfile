# syntax=docker/dockerfile:1

ARG NODE_VERSION=26.15.1
# Keep in sync with "packageManager" in package.json.
ARG PNPM_VERSION=12.31.0

FROM node:${NODE_VERSION}-alpine AS base
ARG PNPM_VERSION
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# Both versions are pinned, so update notices in the build log are noise.
ENV pnpm_config_update_notifier=false
# Node images stopped bundling corepack, so pnpm is installed at the pinned version.
RUN npm install --global --no-update-notifier --allow-scripts=pnpm pnpm@${PNPM_VERSION}
WORKDIR /app

# Resolves and caches every workspace dependency once, keyed only by the manifests.
FROM base AS dependencies
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/room-rules/package.json packages/room-rules/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM dependencies AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @sprintkit/web build

# Production dependencies only: the server runs TypeScript natively, so it needs no build step.
FROM base AS production-dependencies
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/room-rules/package.json packages/room-rules/
COPY apps/server/package.json apps/server/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --prod --filter @sprintkit/server...

FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production
ENV PORT=3000
# Same layout as the monorepo: pnpm links workspace packages with relative paths.
WORKDIR /app
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=node:node /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --chown=node:node packages/shared/package.json ./packages/shared/
COPY --chown=node:node packages/shared/src ./packages/shared/src
COPY --from=production-dependencies --chown=node:node /app/packages/room-rules/node_modules ./packages/room-rules/node_modules
COPY --chown=node:node packages/room-rules/package.json ./packages/room-rules/
COPY --chown=node:node packages/room-rules/src ./packages/room-rules/src
COPY --from=production-dependencies --chown=node:node /app/apps/server/node_modules ./apps/server/node_modules
COPY --chown=node:node apps/server/package.json ./apps/server/
COPY --chown=node:node apps/server/src ./apps/server/src
COPY --chown=node:node tsconfig.base.json package.json ./
COPY --from=build --chown=node:node /app/apps/web/dist ./apps/web/dist
WORKDIR /app/apps/server
# Teams, the song rotation and the weekly wall pictures live here; mount a volume on /data to keep them across deploys.
RUN mkdir /data && chown node:node /data
ENV DATABASE_PATH=/data/sprintkit.db
ENV WALL_PICTURES_PATH=/data/wall-pictures
VOLUME /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "src/index.ts"]
