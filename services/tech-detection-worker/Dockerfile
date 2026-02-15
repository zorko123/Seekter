# Playwright image includes Chromium and system deps
FROM mcr.microsoft.com/playwright:v1.49.0-noble

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build
RUN npm prune --omit=dev

EXPOSE 4000
ENV PORT=4000

CMD ["npm", "start"]
