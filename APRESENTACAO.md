# Roteiro de apresentação

## Antes (15 min antes, na máquina da apresentação)
1. `docker compose up --build` e esperar os logs pararem de rolar. Aplicação em http://localhost:5173.
   - Se o volume `dbdata` for antigo, crie os bancos à mão (comando no comentário de `db/init/01-bancos-dos-servicos.sql`) ou rode `docker compose down -v` antes.
2. **Admin da demo:** suba com `ADMIN_EMAILS=ana@email.com docker compose up` (a conta `ana@email.com` / `123456` vem do seed e vira admin ao subir o server).
3. Faça uma busca no catálogo antes (confirma a internet e aquece o cache).
4. **Plano B sem Docker:** `PG_URL_BASE=postgres://usuario:senha@localhost:5432 ADMIN_EMAILS=ana@email.com node scripts/dev-local.mjs` (precisa de Postgres e `npm install` em cada pasta).
5. Conferência geral: `./scripts/verificar.sh` roda lint, build, todos os testes e o E2E.

## Roteiro (≈ 8 min)
| # | Mostrar | O que dizer |
|---|---|---|
| 1 | Diagrama do README (seção Arquitetura) | O front fala só com o **gateway**. Ele roteia para 5 serviços; 3 deles (social, favoritos, wishlist) têm **banco próprio**. |
| 2 | Login com `ana@email.com` e busca por "one piece" | O catálogo agrega Open Library, **Jikan (mangás)**, TVmaze e FreeToGame em paralelo (`Promise.allSettled`): se uma fonte cai, as outras respondem. |
| 3 | `curl -i "localhost:3000/api/catalogo/obras?q=duna"` duas vezes | Primeira `X-Cache: MISS`, segunda `X-Cache: HIT`: **cache Redis**. Sem Redis o sistema continua, só sem cache. |
| 4 | Favoritar, adicionar à wishlist e seguir outro usuário | Cada ação cai em um serviço diferente, com banco diferente; o perfil junta tudo. |
| 5 | `docker compose stop wishlist` e abrir um perfil | **Degradação**: o resto continua; só a wishlist some. `docker compose start wishlist` e volta. |
| 6 | Painel **/admin** (menu do usuário > Painel admin) | Só admin entra (usuário comum recebe 403). Resumo, busca de usuários e obras, promover/rebaixar. |
| 7 | Admin apaga um usuário que tinha favoritos e seguidores | O monólito apaga e **avisa os 3 serviços** para limpar os dados dele. Se um serviço estiver fora do ar, o aviso vai para uma **fila durável** e é reenviado. |
| 8 | Aba **Auditoria** | Toda ação de admin fica registrada (quem, o quê, quando). |
| 9 | Aba do GitHub Actions | CI: lint, testes por serviço com Postgres, **E2E** (normal e em modo produção) e build das imagens. CD: GHCR + deploy por SSH na EC2, com RDS (um banco por serviço). |

## Perguntas prováveis
- **Por que um banco por serviço?** Cada serviço é dono dos seus dados; nenhum lê o banco do outro. A troca é só por API (`/interno/*` com token).
- **E se um serviço cair?** O gateway devolve 503 só para as rotas dele; o monólito trata como "indisponível" e segue; limpezas ficam na fila e são reenviadas.
- **Segurança:** JWT validado pelos serviços; `INTERNAL_TOKEN` entre serviços; `/api/interno` bloqueado no gateway; em produção os dois segredos são obrigatórios (sem padrão, mínimo 16 caracteres); o cadastro nunca dá papel de admin.
- **O que não está em produção?** O deploy na AWS está escrito (`cd.yml`, `docker-compose.prod.yml`), mas só roda depois de criar RDS/EC2, os secrets e a variável `DEPLOY_ATIVO=true`.
