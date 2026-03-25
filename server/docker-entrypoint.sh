#!/bin/sh
set -e

echo "Running Prisma migrations..."
if [ -d "prisma/migrations" ] && [ "$(ls -A prisma/migrations 2>/dev/null)" ]; then
  npx prisma migrate deploy
else
  if [ "${PRISMA_DB_PUSH_ACCEPT_DATA_LOSS:-true}" = "true" ]; then
    npx prisma db push --skip-generate --accept-data-loss
  else
    npx prisma db push --skip-generate
  fi
fi

if [ "$SEED_DB" = "true" ]; then
  echo "Seeding database..."
  npx tsx prisma/seed.ts || echo "Seeding skipped (may already be seeded)"
fi

echo "Starting server..."
exec "$@"
