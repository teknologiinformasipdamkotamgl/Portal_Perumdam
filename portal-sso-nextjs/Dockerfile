# Multi-stage Dockerfile for portal-sso-nextjs
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm install --legacy-peer-deps

FROM node:20-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_PORTAL_URL=http://localhost:3000
ARG NEXT_PUBLIC_PRESENSI_URL=http://localhost:3001
ARG NEXT_PUBLIC_KEPEGAWAIAN_URL=http://localhost:3002
ARG NEXT_PUBLIC_TETE_URL=http://localhost:3003
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
ENV NEXT_PUBLIC_PRESENSI_URL=$NEXT_PUBLIC_PRESENSI_URL
ENV NEXT_PUBLIC_KEPEGAWAIAN_URL=$NEXT_PUBLIC_KEPEGAWAIAN_URL
ENV NEXT_PUBLIC_TETE_URL=$NEXT_PUBLIC_TETE_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="mysql://dummy:dummy@localhost:3306/presensi"
ENV NEXTAUTH_SECRET="build_dummy_secret"

RUN mkdir -p public/models && cp node_modules/@vladmandic/face-api/model/tiny_face_detector* node_modules/@vladmandic/face-api/model/face_landmark_68_tiny* node_modules/@vladmandic/face-api/model/face_recognition_model* public/models/
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

ENV NODE_ENV=production
ARG NEXT_PUBLIC_PORTAL_URL=http://localhost:3000
ARG NEXT_PUBLIC_PRESENSI_URL=http://localhost:3001
ARG NEXT_PUBLIC_KEPEGAWAIAN_URL=http://localhost:3002
ARG NEXT_PUBLIC_TETE_URL=http://localhost:3003
ENV NEXT_PUBLIC_PORTAL_URL=$NEXT_PUBLIC_PORTAL_URL
ENV NEXT_PUBLIC_PRESENSI_URL=$NEXT_PUBLIC_PRESENSI_URL
ENV NEXT_PUBLIC_KEPEGAWAIAN_URL=$NEXT_PUBLIC_KEPEGAWAIAN_URL
ENV NEXT_PUBLIC_TETE_URL=$NEXT_PUBLIC_TETE_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma

USER nextjs

EXPOSE 3000

CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]

