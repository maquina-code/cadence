# syntax=docker/dockerfile:1
# The public landing page (frontend/src/landing) as a small nginx image.
# Build args: VITE_APP_URL (the app, for the sign-up and login buttons) and VITE_SITE_URL (this page).
# Runtime env: APP_URL, where every path that is not part of the page is redirected.
FROM --platform=$BUILDPLATFORM node:24.21.0-alpine@sha256:ebfe2f90462722a7a4de65e91990e97fe0d401c70e0e762c5b53302f905ec1c1 AS builder

WORKDIR /build

ENV PNPM_CACHE_FOLDER=.cache/pnpm/
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV CYPRESS_INSTALL_BINARY=0

COPY frontend/pnpm-lock.yaml frontend/package.json frontend/pnpm-workspace.yaml ./
RUN npm install -g corepack && corepack enable && \
    pnpm install --frozen-lockfile
COPY frontend/ ./

# Defaults are the production addresses, so the image builds without any extra setting.
ARG VITE_APP_URL=https://app.cadence.maquinacode.com.br
ARG VITE_SITE_URL=https://cadence.maquinacode.com.br
RUN VITE_APP_URL="$VITE_APP_URL" VITE_SITE_URL="$VITE_SITE_URL" pnpm run build:landing

FROM nginx:1.29-alpine

ENV APP_URL=https://app.cadence.maquinacode.com.br
COPY frontend/src/landing/deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /build/dist-landing /usr/share/nginx/html

EXPOSE 80
