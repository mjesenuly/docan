FROM mirror.gcr.io/library/node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/api --include-workspace-root=false
COPY apps/api apps/api
RUN npm run build -w apps/api && npm prune --omit=dev --workspace apps/api

FROM mirror.gcr.io/library/node:22-alpine
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /src/node_modules ./node_modules
COPY --from=build --chown=node:node /src/apps/api/dist ./dist
COPY --from=build --chown=node:node /src/apps/api/evals ./evals
COPY --from=build --chown=node:node /src/apps/api/package.json ./
USER 1000:1000
EXPOSE 8080
CMD ["node", "--import", "./dist/telemetry.js", "dist/server.js"]
