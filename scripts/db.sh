#!/bin/sh
# KaloriAI prisma sarmalayıcı — .env'i yükler, PRISMA_SCHEMA (tanımlıysa) ile çağırır.
#
# Neden: repo iki şema ile çalışır —
#   prisma/schema.prisma        → üretim: PostgreSQL 17 (varsayılan)
#   prisma/schema.sqlite.prisma → z.ai sandbox: SQLite aynası
# Sandbox .env'i PRISMA_SCHEMA=prisma/schema.sqlite.prisma içerir; bu yüzden
# "bun run db:push" sandbox'ta otomatik SQLite'a, üretim sunucusunda (değişken
# tanımsız) PostgreSQL şemasına gider. İki ortam da aynı script'i kullanır.
set -e
cd "$(dirname "$0")/.."
set -a
if [ -f .env ]; then . ./.env; fi
set +a
exec bunx prisma "$@" --schema "${PRISMA_SCHEMA:-prisma/schema.prisma}"
