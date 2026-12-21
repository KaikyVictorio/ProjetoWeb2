# Estante Virtual
<img width="500" height="230" alt="image" src="https://github.com/user-attachments/assets/3ec5fd0d-1232-46f5-8e8e-47628df68d23" />
<img width="500" height="230" alt="image" src="https://github.com/user-attachments/assets/b94fc523-2cd6-42d9-b4fc-1e88d46ec9e1" />

Projeto para disciplina de Desenvolvimento Web 2. <br>
Sistema web de plataforma social pensada para comunidade geek, onde o usuário consegue registrar e compartilhar o que leu, assistiu e jogou, tudo no mesmo lugar. Inspirada no Letterboxd, mas com foco em livros, séries e jogos invés de filmes. <br> 
Cada usuário monta seu perfil, loga obras, escreve reviews, visualiza reviews de outros usuários, mantém favoritos e uma wishlist, e descobre outros usuários pela busca e pelas reviews

## Tecnologias
Front-end: React, React Router, Tailwind CSS <br>
Back-end: Node.js 22, Express, PostgreSQL (`pg`; um banco por microsserviço), JWT <br>
Infraestrutura: Docker

## Como executar
### Pré-requisitos
Node.js 22.13 ou superior (para rodar sem Docker) <br>
Docker Desktop (para rodar com Docker)

### Com Docker
```
git clone https://github.com/KaikyVictorio/ProjetoWeb2.git
cd ProjetoWeb2
docker compose up --build
```
Aplicação em http://localhost:5173 (gateway em http://localhost:3000, monólito em http://localhost:3001). Para ter um admin na demo: `ADMIN_EMAILS=ana@email.com docker compose up`. Roteiro completo da apresentação em [APRESENTACAO.md](APRESENTACAO.md). O banco fica no volume `dbdata` e sobrevive a reinícios.

### Sem Docker
Precisa de um PostgreSQL local e de `npm install` em `client`, `server`, `gateway` e `services/*`. Depois:
```
PG_URL_BASE=postgres://estante:estante@localhost:5432 node scripts/dev-local.mjs
```
O script cria os bancos que faltarem e sobe client, gateway, server e os 4 serviços (aplicação em http://localhost:5173). Para virar admin: `ADMIN_EMAILS=ana@email.com` antes do comando.

### Dados de exemplo
Na primeira execução o banco é populado com obras, usuários, logs, listas etc.
Login de teste: **ana@email.com** / **123456** (outros: anasouza@, brunolima@, carlam@, diegoalves@email.com, mesma senha).
Para começar do zero, apague o volume (`docker compose down -v`) ou a pasta `server/data`. Para subir sem os exemplos, use `SEED=false`.

### Testes da API
```
cd server && npm test
```

## Arquitetura (microsserviços)

O front-end fala só com o **gateway**; ele roteia cada caminho para o serviço dono dos dados. O `server` (monólito) continua dono de usuários, obras, logs e listas, e os serviços extraídos têm **banco PostgreSQL próprio** (nenhum serviço lê o banco de outro).

```
                         ┌────────────┐
 navegador ─▶ client ───▶│  gateway   │ :3000   (nginx do client aponta para gateway:3000)
 (React/nginx)           └─────┬──────┘
        /api/catalogo/*        │  /api/usuarios/:id/(seguir|seguidores|seguindo)
        ┌──────────────────────┼───────────────┬──────────────┬───────────────┐
        ▼                      ▼               ▼              ▼               ▼
  ┌──────────┐          ┌────────────┐   ┌───────────┐  ┌───────────┐   ┌────────────┐
  │ catalogo │ :4001    │   social   │   │ favoritos │  │ wishlist  │   │   server   │ :3001
  │ Open Library        │ :4002      │   │ :4003     │  │ :4004     │   │ (monólito: │
  │ Jikan, TVmaze,      └─────┬──────┘   └─────┬─────┘  └─────┬─────┘   │ resto de   │
  │ FreeToGame │                │               │              │         │ /api/*)    │
  └─────┬──────┘          db: social      db: favoritos  db: wishlist    └─────┬──────┘
        ▼                                                                  db: estante
      Redis (cache, X-Cache HIT/MISS)      server ⇄ serviços: /interno/* com x-token-interno
```

| Serviço | Porta | Responsabilidade | Banco |
|---|---|---|---|
| gateway | 3000 | Roteamento; bloqueia `/api/interno/*`; devolve 503 `{ mensagem }` se um serviço cair | — |
| catalogo | 4001 | Busca em fontes externas (livros, mangás, séries, jogos) com `Promise.allSettled` e cache Redis | Redis (opcional) |
| social | 4002 | Seguir / seguidores / seguindo | `social` |
| favoritos | 4003 | Favoritos por usuário | `favoritos` |
| wishlist | 4004 | Wishlist por usuário | `wishlist` |
| server | 3001 | Usuários, auth (emite o JWT), obras, logs, listas, rotação | `estante` |

**Regras de integração**
- Os serviços só validam o JWT (mesmo `JWT_SECRET` do server). Chamadas entre serviços usam o header `x-token-interno` (`INTERNAL_TOKEN`).
- Em `NODE_ENV=production`, `JWT_SECRET` e `INTERNAL_TOKEN` são **obrigatórios**, com no mínimo 16 caracteres e diferentes do padrão de desenvolvimento; sem isso o serviço não sobe.
- Quando uma conta ou obra é apagada, o server chama `DELETE /interno/usuarios/:id` e `DELETE /interno/obras/:id` nos serviços para remover os dados órfãos. Se um serviço estiver fora do ar o server segue funcionando e registra o aviso no log.
- Cache do catálogo: `REDIS_URL` liga o cache (TTL em `CACHE_TTL_SEGUNDOS`, padrão 600). Sem Redis tudo funciona, só sem cache. Respostas parciais (alguma fonte caiu) não são guardadas.

**Bancos no Docker local:** `db/init/01-bancos-dos-servicos.sql` cria `social`, `favoritos` e `wishlist` na primeira subida do volume `dbdata`. Mesmo com um volume antigo, cada serviço **cria o próprio banco se ele não existir** e espera o Postgres ficar pronto, então não é preciso criar nada à mão.

**Teste ponta a ponta (sem Docker):** `PG_URL_BASE=postgres://estante:estante@localhost:5432 node scripts/e2e.mjs` sobe gateway + serviços como processos, passa por cadastro, favoritos, wishlist, seguir, catálogo e confere que apagar conta/obra limpa os dados nos três bancos. Com `E2E_PRODUCAO=1` ele imita as imagens `prod` (instala com `npm ci --omit=dev` e sobe com `NODE_ENV=production`). Os dois modos rodam no CI (job `e2e`).

**Tudo de uma vez:** `./scripts/verificar.sh` (lint, build, testes de todos os pacotes e E2E nos dois modos). Para limpar o repositório antes do primeiro push: `./scripts/preparar-repo.sh`.

**Testes:** `npm test` em `server`, `services/social`, `services/favoritos`, `services/wishlist` (precisam de `DATABASE_URL`), `services/catalogo` e `gateway` (sem banco nem rede).

## Deploy (CD)

### Testar o CD sem fazer deploy
Três níveis, do mais simples ao mais completo. Nenhum precisa de EC2, RDS ou secrets.

1. **Localmente, sem GitHub:** `./scripts/verificar.sh` (testes, E2E normal e em modo produção) e, para testar o compose de produção com as imagens `prod`:
   ```
   cp .env.prod-teste.example .env.prod-teste
   docker compose --env-file .env.prod-teste -f docker-compose.prod.yml -f docker-compose.prod-teste.yml up --build
   ```
   Abra http://localhost:8080. Usa um Postgres em container no lugar do RDS e valores fictícios de segredos (exige Docker Compose 2.24+).
2. **No GitHub, só construindo as imagens:** crie a variável `DEPLOY_ATIVO=true` e rode Actions > **CD** > Run workflow com `modo = sem-publicar`. Constrói as 7 imagens `prod` sem enviar nada.
3. **No GitHub, publicando no GHCR sem deploy:** mesmo caminho com `modo = somente-imagens`. Testa o login e a permissão de escrita no GHCR. Só o modo `completo` (e o disparo automático após o CI) executa o job `deploy` por SSH.

O botão "Run workflow" só aparece depois que o `cd.yml` está na `main`.


1. O workflow **CI** roda em `main`/`develop`. Quando passa em `main`, o **CD** (`.github/workflows/cd.yml`) publica as 7 imagens (`target: prod`) no GHCR como `ghcr.io/<dono>/projetoweb2-<nome>` com as tags `latest` e o SHA do commit.
2. O job `deploy` copia `docker-compose.prod.yml` para `~/estante/` na EC2 e executa `docker compose pull && up -d` por SSH.
3. **Ligar o CD:** crie a variável de repositório `DEPLOY_ATIVO=true`. Sem ela o CD é ignorado (não falha).
4. **Secrets** (environment `producao`): `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`.
5. **Na EC2** (uma vez): instalar Docker + Compose plugin, criar `~/estante/.env` com `JWT_SECRET`, `INTERNAL_TOKEN`, `RDS_HOST`, `RDS_USER`, `RDS_PASSWORD`, e liberar a porta 80.
6. **RDS (PostgreSQL 16)**: uma instância com um banco por serviço. Liberar a porta 5432 só para o security group da EC2 e criar os bancos uma vez:
   ```
   psql "postgres://$RDS_USER:$RDS_PASSWORD@$RDS_HOST:5432/postgres" \
     -c 'CREATE DATABASE estante' -c 'CREATE DATABASE social' \
     -c 'CREATE DATABASE favoritos' -c 'CREATE DATABASE wishlist'
   ```
   As tabelas são criadas pelos próprios serviços ao subir.

## Painel admin

Rota `/admin` no client (link "Admin" na navbar só para quem é admin), com as abas **Resumo** (totais), **Usuários**, **Obras** e **Auditoria**. A API fica em `/api/admin/*` no monólito e exige `papel = 'admin'`, lido do banco a cada requisição (rebaixar vale na hora).

| Rota | O que faz |
|---|---|
| `GET /api/admin/resumo` | Totais de usuários, admins, obras, logs e listas |
| `GET /api/admin/usuarios?q=&limite=&offset=` | Lista/busca usuários (nome, usuário ou e-mail) |
| `PATCH /api/admin/usuarios/:id/papel` | `{ papel: "admin" \| "usuario" }`; não vale para a própria conta |
| `DELETE /api/admin/usuarios/:id` | Apaga a conta; recusa a si mesmo e outros admins (rebaixe antes) |
| `GET /api/admin/obras?q=&categoria=` | Lista/busca obras |
| `DELETE /api/admin/obras/:id` | Apaga a obra |
| `POST /api/admin/limpezas/reenviar` | Dá mais uma rodada de tentativas às limpezas que esgotaram (botão no Resumo) |
| `GET /api/admin/auditoria` | Histórico das ações administrativas (quem, o quê, quando) |

**Limpeza (RN08):** apagar usuário ou obra pelo painel segue o mesmo caminho das exclusões normais: o monólito apaga e avisa `social`, `favoritos` e `wishlist` (`DELETE /interno/usuarios/:id` e `/interno/obras/:id`), que removem os dados órfãos. O aviso passa por uma **fila durável** (tabela `limpezas_pendentes` no banco do monólito): é gravado antes de ser enviado e, se o serviço estiver fora do ar, reenviado em segundo plano com espera crescente (10s, 20s, 40s... até 1h, máximo de 12 tentativas). Os `DELETE /interno/...` são idempotentes, então reenviar é seguro. A exclusão vale mesmo com o serviço fora do ar, e o Resumo do painel mostra quantas limpezas estão aguardando ou esgotaram as tentativas.

**Como virar admin:** o cadastro nunca concede o papel. Cadastre a conta, ponha o e-mail em `ADMIN_EMAILS` (`server/.env`, ou `.env` da EC2 em produção) e reinicie o server. Depois, admins podem promover outros pelo painel.

## O que é CRUD no sistema
| Recurso | Criar | Ler | Atualizar | Excluir |
| --- | --- | --- | --- | --- |
| Conta | cadastro | perfil público/próprio | editar perfil | excluir conta |
| Obras | cadastrar obra | busca e página da obra | editar (quem cadastrou) | excluir (quem cadastrou) |
| Logs / reviews | modal "novo log" | perfil, página da obra, home | editar log | excluir log |
| Listas | criar lista | listas, perfil | editar lista | excluir lista |
| Favoritos, wishlist, rotação atual | adicionar | perfil | – | remover |
| Nota da obra | dar nota | média na obra | mudar nota | nota 0 remove |
| Seguir | seguir | contadores | – | deixar de seguir |

## Regras de negócio

| Código | Regra | Onde é aplicada | Se violada |
|---|---|---|---|
| RN01 | É preciso estar logado para criar, editar ou apagar logs e para alterar a rotação atual. | `routes/logs.js`, `routes/me.js` (`exigirLogin`) | 401 |
| RN02 | Só é possível registrar um log de uma obra que exista no sistema. | `routes/logs.js` | 404 |
| RN03 | Cada log guarda nota, texto (até 5000 caracteres), marcação de spoiler, marcação "já fiz antes" e data. Nota e data são validadas no servidor. | `routes/logs.js` (`dadosDoLog`) | 400 |
| RN04 | Uma pessoa pode registrar vários logs da mesma obra (por exemplo, ao reler ou rejogar). O campo "já fiz antes" indica isso. | `routes/logs.js` | — |
| RN05 | A nota atual da pessoa para uma obra é a do último log salvo com nota maior que zero. Um log sem nota não apaga a nota anterior. | `routes/logs.js` (`sincronizarNota`, tabela `notas`) | — |
| RN06 | Só o dono pode editar ou apagar o próprio log. | `routes/logs.js` (`logDoUsuario`) | 403 (de outra pessoa) ou 404 (inexistente) |
| RN07 | O feed da comunidade mostra os logs do mais recente ao mais antigo, com paginação (20 por página por padrão, no máximo 50). | `routes/logs.js` (`GET /feed`) | — |
| RN08 | A rotação atual aceita no máximo 4 obras por categoria (livros, séries e jogos). Adicionar uma obra que já está na rotação não duplica nem conta contra o limite. | `routes/me.js` | 400 |
| RN09 | A rotação atual é sempre a da pessoa logada, e remover uma obra que já não está lá não gera erro. | `routes/me.js` | — |
| RN10 | Nome de usuário e e-mail são únicos, sem diferenciar maiúsculas de minúsculas. | `schema.sql` (índices únicos em `LOWER(usuario)` e `LOWER(email)`), `routes/auth.js` | 409 |
| RN11 | Uma obra importada do catálogo não se duplica (identificada pela fonte e pelo id externo). | `schema.sql` (índice único em `obras(fonte, id_externo)`), `routes/obras.js` | — |
| RN12 | Cada usuário pode ter no máximo 5 favoritos por categoria. | `` | — |
| RN13 | Para seguir ou deixar de seguir alguém é preciso estar logado. Seguir é uma relação entre dois usuários: cada pessoa segue a outra no máximo uma vez, não pode seguir a si mesma, e os contadores de seguidores e seguindo do perfil refletem essas relações. | `routes/usuarios.js` (`POST` e `DELETE /usuarios/:id/seguir`), tabela de seguidores | — |
| RN14 | Para criar uma lista é preciso estar logado. O nome é obrigatório e a descrição é opcional. As obras da lista são ordenadas, com a mais recente adicionada no topo, e a mesma obra não pode aparecer duas vezes na mesma lista. | `routes/listas.js` (`POST /listas`) | 400 sem nome |
| RN15 | Só o dono da lista pode editá-la ou apagá-la, portanto os botões de editar e excluir só aparecem para o mesmo. | `routes/listas.js` (`PUT` e `DELETE /listas/:id`) | 403 |
| RN16 | As listas da comunidade são públicas para leitura, mesmo sem login. Cada lista exibe título, descrição, autor e até 5 capas de prévia. A aba "Listas" do perfil mostra apenas as listas da própria pessoa. | `routes/listas.js` (`GET /listas?limite=12`), `routes/usuarios.js` | — |
| RN17 | A wishlist é a lista pessoal de obras que a pessoa quer ler, assistir ou jogar. É preciso estar logado para adicionar ou remover obras, e cada uma só aparece uma vez. A wishlist é pública: qualquer pessoa pode ver a de outro usuário, e cada pessoa só altera a sua. Cada categoria tem sua wishlist própria. | `services/wishlist` (via gateway, `/api/me/wishlist`) | — |
| RN18 | O acervo reúne as obras que a pessoa já logou: uma obra só entra nele depois de ter pelo menos um log, e sai quando todos os seus logs forem apagados. Todas as obras aparecem juntas, uma única vez cada, com um filtro opcional por livro, série ou jogo. | `routes/usuarios.js` ou `routes/logs.js` (consulta de logs agrupados por obra) | — |

> Favoritos e wishlist são tratados pelos microsserviços `services/favoritos` e `services/wishlist`, atrás do gateway. Suas regras estão documentadas junto de cada serviço.

## API (resumo)
`/api/auth` (cadastro, login, me) · `/api/usuarios` · `/api/obras` · `/api/logs` · `/api/listas` · `/api/me/{favoritos,wishlist,rotacao}`.
Erros voltam como `{ "mensagem": "..." }`. Rotas de escrita exigem `Authorization: Bearer <token>`.
