# Multi-stage Dockerfile for presensi-nextjs
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

FROM node:20-alpine AS builder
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
ENV DATABASE_URL="mysql://dummy:dummy@localhost:3306/presensi"
ENV KEPEGAWAIAN_DATABASE_URL="mysql://dummy:dummy@localhost:3306/presensi"
ENV SSO_DATABASE_URL="mysql://dummy:dummy@localhost:3306/presensi"
ENV NEXTAUTH_SECRET="build_dummy_secret"

RUN npx prisma generate --schema=prisma/schema.prisma
RUN npx prisma generate --schema=prisma/schema_kep.prisma
RUN npx prisma generate --schema=prisma/sso.prisma
RUN npm run build

FROM node:20-alpine AS runner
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
ENV PORT=3001

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/prisma ./prisma

# Ensure upload directory exists and is writable by nextjs user
RUN mkdir -p /app/public/foto /app/public/foto_pegawai /app/public/uploads/event && chown -R nextjs:nodejs /app/public/foto /app/public/foto_pegawai /app/public/uploads

USER nextjs

EXPOSE 3001

CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3001"]

