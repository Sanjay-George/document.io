FROM node:24.24.0-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS base

# Stage 1: Install dependencies
FROM base as builder
# RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package*.json ./
RUN npm ci

# Copy all backend source files
COPY *.ts ./
COPY tsconfig.json ./
COPY libs ./libs

# Build TS
RUN npm run build



# Stage 2: Final image
FROM base as backend
WORKDIR /app
ENV NODE_ENV=production
# docker-compose.yml publishes the port on 127.0.0.1 only.
ENV LISTEN_HOST=0.0.0.0

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nodejs

COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY package*.json ./

# Copy .env file and update
COPY .env ./
RUN sed -i -e 's/MONGO_HOST=localhost/MONGO_HOST=mongo/' -e 's/MONGO_PORT=.*/MONGO_PORT=27017/' .env

RUN npm ci --omit=dev
# The running app doesn't need npm; removing it drops its vulnerable packages.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx && apk upgrade --no-cache

USER nodejs
EXPOSE 5001

CMD [ "node", "dist/server.js" ]


