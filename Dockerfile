# Member web image for Cloud Run. NEXT_PUBLIC_* values are baked into the client
# bundle at build time, so each environment needs its own image.
FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Member API base URL, e.g. https://api.plasurf.com/api/v1. Empty builds the in-app fake server.
ARG NEXT_PUBLIC_API_BASE_URL=""
ARG NEXT_PUBLIC_KAKAO_MAP_APP_KEY=""
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:24-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 8080
CMD ["node", "server.js"]
