FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js s3.js ./
ENV PORT=80
EXPOSE 80
CMD ["node", "server.js"]
