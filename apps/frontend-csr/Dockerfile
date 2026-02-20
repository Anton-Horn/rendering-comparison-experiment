# Stage 1: Dependencies
FROM oven/bun:1.3.5-slim AS deps
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install

# Stage 2: Builder
FROM oven/bun:1.3.5-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG API_URL=http://localhost:3001
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV API_URL=${API_URL}

RUN bun run build

# Stage 3: Runner
FROM oven/bun:1.3.5-slim AS runner
WORKDIR /app

ARG API_URL=http://localhost:3001
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV API_URL=${API_URL}

RUN apt-get update && apt-get install -y adduser curl && rm -rf /var/lib/apt/lists/*
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3004

ENV PORT=3004
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
