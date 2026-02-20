# Stage 1: Dependencies
FROM oven/bun:1.3.5-slim AS deps
WORKDIR /app
COPY apps/frontend-isr/package.json apps/frontend-isr/bun.lock* ./
RUN bun install

# Stage 2: API prep for build-time data fetching
FROM oven/bun:1.3.5-slim AS api-prep
WORKDIR /api
COPY apps/api/package.json ./
RUN bun install --production
COPY apps/api/src ./src
COPY apps/api/tsconfig.json ./

# Stage 3: Builder
FROM oven/bun:1.3.5-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY apps/frontend-isr/ ./
COPY --from=api-prep /api /api

ARG API_URL=http://localhost:3001
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV API_URL=${API_URL}

COPY apps/frontend-isr/build-with-api.sh /build-with-api.sh
RUN chmod +x /build-with-api.sh

RUN /build-with-api.sh

# Stage 4: Runner
FROM oven/bun:1.3.5-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update && apt-get install -y adduser curl && rm -rf /var/lib/apt/lists/*
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3003

ENV PORT=3003
ENV HOSTNAME=0.0.0.0

CMD ["bun", "server.js"]
