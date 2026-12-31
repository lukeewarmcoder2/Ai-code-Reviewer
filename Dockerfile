# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

# Build toolchain only in builder stage (fallback if better-sqlite3 compiles from source)
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY tests ./tests
COPY docs ./docs
COPY drizzle ./drizzle

RUN npm run build && npm prune --omit=dev

# ─── Minimal production runtime ──────────────────────────────────────────────
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3001 \
    DATABASE_URL=/data/reviews.db

RUN mkdir -p /data && chown node:node /data

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist/src ./dist/src
COPY --from=builder --chown=node:node /app/docs ./docs
COPY --from=builder --chown=node:node /app/drizzle ./drizzle

USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3001/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["sh", "-c", "node dist/src/db/migrate.js && exec node dist/src/index.js"]
