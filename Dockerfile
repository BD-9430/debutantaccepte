FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY server.js ./
COPY db.js ./
COPY filters.js ./
COPY public/ ./public/

RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3500
ENV HOST=0.0.0.0

EXPOSE 3500

CMD ["node", "server.js"]
