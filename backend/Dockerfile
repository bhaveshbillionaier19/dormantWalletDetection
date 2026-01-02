# Dockerfile for Dormant Guardian Backend
# Cache bust: v2
FROM node:20-alpine

WORKDIR /app

# Copy all source files first
COPY . .

# Install ALL dependencies (including dev for build)
RUN npm install

# Build TypeScript
RUN npm run build

# Remove dev dependencies after build
RUN npm prune --production

# Expose port
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/health || exit 1

# Start the server
CMD ["node", "dist/index.js"]
