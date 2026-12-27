FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

# Install workspace dependencies for @vendora/web and @vendora/shared
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile --filter @vendora/web...

# Copy source
COPY packages/shared ./packages/shared
COPY packages/tokens ./packages/tokens
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ARG NEXT_PUBLIC_ROOT_DOMAIN=localhost:3000
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_ROOT_DOMAIN=${NEXT_PUBLIC_ROOT_DOMAIN}
ENV NEXT_TELEMETRY_DISABLED=1

# Build shared package and Next.js app
RUN pnpm --filter @vendora/shared build && pnpm --filter @vendora/web build

WORKDIR /app/apps/web
ENV NODE_ENV=production
EXPOSE 3000

CMD ["pnpm", "start"]
