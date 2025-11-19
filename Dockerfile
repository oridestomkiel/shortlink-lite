FROM oven/bun:1.1-alpine AS base

WORKDIR /app

# Install dependencies
FROM base AS deps
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile --production

# Development stage
FROM base AS dev
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile
COPY . .
CMD ["bun", "run", "dev"]

# Production build
FROM base AS builder
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

# Production runtime
FROM base AS runner

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S bunuser -u 1001

# Create data directory
RUN mkdir -p /app/data && chown -R bunuser:nodejs /app

COPY --from=deps --chown=bunuser:nodejs /app/node_modules ./node_modules
COPY --chown=bunuser:nodejs . .

USER bunuser

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_PATH=/app/data/shortlink.db

# Run migrations and start server
CMD ["sh", "-c", "bun run db:migrate && bun run start"]
