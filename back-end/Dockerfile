# Debian-based (not Alpine): onnxruntime-node ships glibc-only binaries that
# cannot load under musl (missing ld-linux-x86-64.so.2).
FROM node:22-slim AS build
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    PORT=5000

WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ghostscript \
      fontconfig \
      fonts-dejavu \
      fonts-liberation \
      fonts-noto-core \
      fonts-noto-cjk \
      fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

USER node

EXPOSE 5000
CMD ["node", "dist/main.js"]
