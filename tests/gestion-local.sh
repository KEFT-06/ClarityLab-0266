#!/usr/bin/env bash
# Exécute sur une base isolée : ni écriture en prévisualisation ni secrets réels.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v pdftotext >/dev/null
command -v prlimit >/dev/null
workspace="$(mktemp -d)"
trap 'rm -rf -- "$workspace"' EXIT
export DATABASE_URL="file:$workspace/opspilot.db"
export DATABASE_AUTH_TOKEN=local-placeholder
export WEBSITE_URL=http://localhost:4200
export BETTER_AUTH_SECRET="$(bun --print 'crypto.randomUUID() + crypto.randomUUID()')"
export APPLICATION_ID=local-demo VITE_APPLICATION_ID=local-demo
export VITE_RUNABLE_AUTH_ISSUER=https://auth.example.invalid
export OPSPILOT_ALLOW_DEMO_SEED=1
(
  cd packages/web
  bun run db:migrate
  bun --env-file=../../.env scripts/seed-gestion.ts
  bun --env-file=../../.env scripts/seed-gestion.ts
)
bun test packages/web/src/api/services packages/web/scripts/gestion.integration.test.ts
bun packages/web/scripts/evaluate-gestion.ts
