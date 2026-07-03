# ---- build ----
FROM node:22-slim AS build
WORKDIR /app
# OpenSSL is required by Prisma's engines (not present on -slim).
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm prisma generate && pnpm run build

# ---- runtime ----
FROM node:22-slim AS runtime
WORKDIR /app
# OpenSSL for the Prisma query engine + migrate deploy at runtime.
RUN apt-get update -y && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
# Reuse the already-installed deps (incl. the Prisma CLI needed for migrate deploy)
# and the generated client — no second network install.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/dist ./dist
EXPOSE 3001
# Apply migrations then boot.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/main.js"]
