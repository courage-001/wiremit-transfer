# =============================================================
# Docker image for the Wiremit transfers API
# =============================================================
# Small official Node.js image (Alpine Linux)
FROM node:22-alpine

WORKDIR /app

# Copy only the package files first. Docker caches this layer, so
# packages are only reinstalled when package.json changes.
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

# Then copy the application code
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Do not run as root inside the container
USER node

# Docker marks the container unhealthy if /health stops answering
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "src/server.js"]
