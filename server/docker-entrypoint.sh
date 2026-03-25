#!/bin/sh
set -e

echo "Running Prisma migrations..."
npx prisma db push --skip-generate

if [ "$SEED_DB" = "true" ]; then
  echo "Seeding database..."
  npx tsx prisma/seed.ts || echo "Seeding skipped (may already be seeded)"
fi

echo "Starting server..."
exec "$@"
