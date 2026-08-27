# ============================================
# Lead Hunter — Multi-stage Dockerfile
# ============================================

# Stage 1: Build frontend
FROM node:18-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --silent
COPY frontend/ ./
RUN npm run build

# Stage 2: Build backend
FROM node:18-slim AS backend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --silent
COPY tsconfig.json ./
COPY src/ ./src/
RUN npx tsc

# Stage 3: Production runtime
FROM node:18-slim AS runtime

# Install Playwright system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    wget ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 \
    libatk1.0-0 libcups2 libdbus-1-3 libdrm2 libgbm1 libgtk-3-0 \
    libnspr4 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
    libxshmfence1 xdg-utils libpango-1.0-0 libcairo2 libx11-xcb1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files and install production deps only
COPY package*.json ./
RUN npm ci --omit=dev --silent

# Install Playwright Chromium browser
RUN npx playwright install chromium

# Copy built backend
COPY --from=backend-builder /app/dist ./dist

# Copy built frontend into public/
COPY --from=frontend-builder /app/public ./public

# Copy config files
COPY ecosystem.config.js ./
COPY config/ ./config/
COPY .env.example ./.env.example

# Create data directory
RUN mkdir -p data

# Environment defaults
ENV NODE_ENV=production
ENV PORT=3456

EXPOSE 3456

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3456/api/health || exit 1

# Start server (dist/server.js includes worker auto-start)
CMD ["node", "dist/server.js"]
