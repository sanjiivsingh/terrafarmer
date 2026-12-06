# Stage 1: Build React + Vite + Tailwind client
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY client/package.json client/package-lock.json ./client/
RUN npm --prefix client ci

COPY client ./client
RUN npm run build

# Stage 2: Production Node.js runtime with git for GitHub repo cloning
FROM node:22-alpine AS runner
RUN apk add --no-cache git
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 4000
CMD ["node", "server/index.js"]
