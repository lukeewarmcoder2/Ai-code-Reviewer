# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

# Build toolchain only in builder stage (fallback if better-sqlite3 compiles from source)
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Avoid touching /data while Next.js collects route data at build time
ENV NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL=:memory:

RUN npm run build

# ─── Minimal standalone runtime ──────────────────────────────────────────────
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=/data/reviews.db

# Run as node (1000:1000) to match backend container UID/GID on shared SQLite WAL volume
RUN mkdir -p /data && chown node:node /data

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/pricing').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
