FROM oven/bun:1.3.5-slim AS base

FROM base AS deps
WORKDIR /app
COPY package.json bun.lockb* ./
RUN bun install --production

FROM base AS build
WORKDIR /app
COPY package.json bun.lockb* ./
RUN bun install
COPY tsconfig.json ./
COPY src ./src
RUN bun run typecheck

FROM base AS production
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3001/healthz || exit 1
CMD ["bun", "run", "src/index.ts"]
