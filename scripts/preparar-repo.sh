#!/usr/bin/env bash
# Limpa o repositório antes do primeiro push: tira do Git o que não deve ser versionado.
# (O .gitignore sozinho não remove arquivos que JÁ foram commitados.)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

for alvo in node_modules client/node_modules server/node_modules gateway/node_modules services/*/node_modules client/dist server/data; do
  if git ls-files --error-unmatch "$alvo" >/dev/null 2>&1 || [ -n "$(git ls-files "$alvo" | head -1)" ]; then
    echo "removendo do Git (continua no disco): $alvo"
    git rm -r --cached --quiet "$alvo"
  fi
done

git ls-files | grep -E '(^|/)\.env$' && echo "ATENÇÃO: há arquivo .env versionado acima; remova com git rm --cached" || echo "nenhum .env versionado"
echo; git status --short | head -20
echo; echo "Revise e faça:  git commit -m 'chore: tira node_modules do versionamento'"
