# ---- Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY server/package.json server/package-lock.json* ./
RUN npm ci

# ---- Build ----
FROM deps AS builder
COPY server/prisma ./prisma
RUN npx prisma generate
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npx tsc

# ---- Production ----
FROM node:20-alpine

WORKDIR /app


RUN addgroup --system --gid 1001 appgroup && \
    adduser --system --uid 1001 appuser

# Copy all node_modules (need prisma CLI for migrations at runtime)
COPY --from=deps /app/node_modules ./node_modules
# Overlay generated prisma client
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/dist ./dist

COPY server/package.json ./
COPY server/prisma ./prisma
COPY server/docker-entrypoint.sh ./

RUN mkdir -p uploads && chown -R appuser:appgroup uploads &&\
    chmod +x docker-entrypoint.sh

USER appuser

EXPOSE 8001

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
