# syntax=docker/dockerfile:1.7
# Image de production Afrinex (Next.js « standalone ») — construite par GitHub Actions, servie sur EC2 derrière Caddy.

FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
COPY scripts ./scripts
# postinstall : prisma generate + moteur WASM Lottie copié dans public/lottie
RUN npm ci --no-audit --no-fund

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_SITE_URL=https://www.afrinexit.com
ARG NEXT_PUBLIC_MEDIA_CDN_URL=https://www.afrinexit.com
# Valeurs factices pour le build seulement (lecture paresseuse de l'env, aucune base au build) ;
# les vraies valeurs viennent de /opt/afrinex/app.env à l'exécution.
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_MEDIA_CDN_URL=$NEXT_PUBLIC_MEDIA_CDN_URL \
    DATABASE_URL=postgresql://build:build@127.0.0.1:1/build \
    BETTER_AUTH_SECRET=build-only-secret-build-only-secret-xx \
    BETTER_AUTH_URL=$NEXT_PUBLIC_SITE_URL \
    S3_BUCKET=build S3_REGION=eu-north-1 \
    MEDIA_CDN_URL=$NEXT_PUBLIC_MEDIA_CDN_URL \
    SMTP_HOST=localhost SMTP_PORT=587 MAIL_FROM=build@afrinexit.com \
    CRON_SECRET=build-only-cron-secret-build-only-cron \
    IP_HASH_SALT=build-only-salt-123
RUN npm run build
# Seed en un seul fichier (aucun tsx en production) : docker exec afrinex-web node /app/migrate/seed.mjs
RUN npx esbuild prisma/seed.ts --bundle --platform=node --format=esm --target=node22 --outfile=/app/seed.mjs \
      --external:pg-native --log-level=warning \
      --banner:js="import{createRequire}from'module';const require=createRequire(import.meta.url);"

# CLI Prisma seul (migrations au démarrage), sans les dépendances de développement de l'app.
FROM node:22-alpine AS migrate
WORKDIR /migrate
COPY package.json ./package.app.json
RUN PRISMA=$(node -p "require('./package.app.json').devDependencies.prisma || require('./package.app.json').dependencies.prisma") \
 && npm init -y >/dev/null && npm install --no-audit --no-fund --omit=dev "prisma@$PRISMA" && rm package.app.json

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 \
    NODE_EXTRA_CA_CERTS=/etc/ssl/certs/rds-eu-north-1.pem
# Autorité de certification RDS (non publique) : TLS vérifié vers la base (sslmode=verify-full).
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/eu-north-1/eu-north-1-bundle.pem /etc/ssl/certs/rds-eu-north-1.pem
RUN addgroup -S -g 1001 app && adduser -S -u 1001 -G app app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/assets ./assets
COPY --from=migrate --chown=app:app /migrate/node_modules ./migrate/node_modules
COPY --chown=app:app prisma ./migrate/prisma
COPY --chown=app:app prisma.config.ts ./migrate/prisma.config.ts
COPY --from=build --chown=app:app /app/seed.mjs ./migrate/seed.mjs
COPY --chmod=755 infra/ec2/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
USER app
EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
