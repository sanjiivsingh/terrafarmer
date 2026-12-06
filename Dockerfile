# Stage 1: Build React + Vite + Tailwind client
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY client/package.json client/package-lock.json ./client/
RUN npm --prefix client ci

COPY client ./client
RUN npm run build

# Stage 2: Lightweight production runtime with git for GitHub cloning
FROM node:22-alpine AS runner
RUN apk add --no-cache git && rm -rf /var/cache/apk/*
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server ./server
COPY --from=builder /app/client/dist ./client/dist

LABEL org.opencontainers.image.title="TerrAPS" \
      org.opencontainers.image.version="1.1.0" \
      org.opencontainers.image.description="One Point Solutions for Terraform"

EXPOSE 4000
CMD ["node", "server/index.js"]
