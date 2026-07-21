FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

FROM base AS runner
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY docker/entrypoint.js ./docker/entrypoint.js

EXPOSE 3000
ENTRYPOINT ["node", "docker/entrypoint.js"]
