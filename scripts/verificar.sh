#!/usr/bin/env bash
# Roda TUDO que dá para validar sem Docker: lint/build do client, testes de cada pacote e o E2E (normal e produção).
# Uso: PG_URL_BASE=postgres://estante:estante@localhost:5432 ./scripts/verificar.sh
set -uo pipefail
cd "$(dirname "$0")/.."
BASE="${PG_URL_BASE:-postgres://estante:estante@localhost:5432}"
falhas=0
passo() { echo; echo "==> $1"; shift; if "$@"; then echo "OK"; else echo "FALHOU"; falhas=$((falhas+1)); fi; }

for d in server gateway services/catalogo services/social services/favoritos services/wishlist client; do
  [ -d "$d/node_modules" ] || (cd "$d" && npm ci --silent)
done

passo "client: lint" bash -c "cd client && npm run lint"
passo "client: build" bash -c "cd client && npm run build"
passo "gateway: testes" bash -c "cd gateway && npm test"
passo "catalogo: testes" bash -c "cd services/catalogo && npm test"
passo "server: testes" bash -c "cd server && DATABASE_URL=$BASE/estante npm test"
for s in social favoritos wishlist; do
  passo "$s: testes" bash -c "cd services/$s && DATABASE_URL=$BASE/$s npm test"
done
passo "E2E (desenvolvimento)" env PG_URL_BASE="$BASE" node scripts/e2e.mjs
passo "E2E (produção)" env PG_URL_BASE="$BASE" E2E_PRODUCAO=1 node scripts/e2e.mjs

echo; [ "$falhas" -eq 0 ] && echo "TUDO CERTO" || echo "$falhas etapa(s) falharam"
exit "$falhas"
