#!/bin/sh
# Migrations Prisma avant le démarrage (RUN_MIGRATIONS=true), puis serveur Next.
set -e
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[afrinex] prisma migrate deploy"
  # Le moteur de migration Prisma ne connaît pas « verify-full » : chiffrement exigé (require) pour cette étape.
  (cd /app/migrate && DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/sslmode=verify-full/sslmode=require/')" \
    node node_modules/prisma/build/index.js migrate deploy --config prisma.config.ts)
fi
exec "$@"
