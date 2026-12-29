FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY lib ./lib
COPY public ./public
COPY vault ./vault
COPY server.js ./
EXPOSE 3000
CMD ["node", "server.js"]
