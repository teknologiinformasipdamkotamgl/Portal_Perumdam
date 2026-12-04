# Multi-stage Dockerfile for tete (Digital Signature)
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_PORTAL_URL=http://localhost:3000
ARG NEXT_PUBLIC_PRESENSI_URL=http://localhost:3001
ARG NEXT_PUBLIC_KEPEGAWAIAN_URL=http://localhost:3002
ARG NEXT_PUBLIC_TETE_URL=http://localhost:3003
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
ENV NEXT_PUBLIC_PRESENSI_URL=$NEXT_PUBLIC_PRESENSI_URL
ENV NEXT_PUBLIC_KEPEGAWAIAN_URL=$NEXT_PUBLIC_KEPEGAWAIAN_URL
ENV NEXT_PUBLIC_TETE_URL=$NEXT_PUBLIC_TETE_URL
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://dummy:dummy@localhost:5432/digital_signature_db?schema=public"
ENV KEPEGAWAIAN_DATABASE_URL="mysql://dummy:dummy@localhost:3306/kepegawaian"
ENV REDIS_URL="redis://localhost:6379"
ENV APP_URL="http://localhost:3003"

RUN npx prisma generate
RUN npx prisma generate --schema=prisma/schema_kep.prisma
RUN npm run build

FROM node:22-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production
ARG NEXT_PUBLIC_PORTAL_URL=http://localhost:3000
ARG NEXT_PUBLIC_PRESENSI_URL=http://localhost:3001
ARG NEXT_PUBLIC_KEPEGAWAIAN_URL=http://localhost:3002
ARG NEXT_PUBLIC_TETE_URL=http://localhost:3003
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
ENV NEXT_PUBLIC_PRESENSI_URL=$NEXT_PUBLIC_PRESENSI_URL
ENV NEXT_PUBLIC_KEPEGAWAIAN_URL=$NEXT_PUBLIC_KEPEGAWAIAN_URL
ENV NEXT_PUBLIC_TETE_URL=$NEXT_PUBLIC_TETE_URL
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3003

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy built application and required assets
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src ./src
COPY --from=builder /app/workers ./workers
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Ensure storage directories exist and have proper permissions
RUN mkdir -p /app/storage/docs /app/storage/final /app/storage/intermediate && chown -R nextjs:nodejs /app/storage

USER nextjs

EXPOSE 3003

CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3003"]

