FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache bubblewrap util-linux poppler-utils tesseract-ocr tesseract-ocr-data-eng

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY src ./src
COPY scripts ./scripts

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV PEACEAI_DATA_DIR=/app/data

VOLUME ["/app/data"]
EXPOSE 3000

RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

CMD ["node", "src/server.js"]
