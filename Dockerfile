# Build stage: compile the React client (dist/client) and the Express server (dist/server).
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Vite inlines VITE_* variables at build time, so the publishable key must be present here (fly.toml [build.args], D-13).
ARG VITE_STRIPE_PUBLISHABLE_KEY
RUN npm run build

# Runtime stage: production dependencies and the build output only. No source, no .env.
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "dist/server/index.js"]
