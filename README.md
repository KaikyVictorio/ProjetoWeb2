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
Aplicação em http://localhost:5173 (API em http://localhost:3001). O banco fica no volume `dbdata` e sobrevive a reinícios.

### Sem Docker
```
# terminal 1
cd server && cp .env.example .env && npm install && npm run dev
# terminal 2
cd client && npm install && npm run dev
```

### Dados de exemplo
Na primeira execução o banco é populado com obras, usuários, logs, listas etc.
Login de teste: **ana@email.com** / **123456** (outros: anasouza@, brunolima@, carlam@, diegoalves@email.com, mesma senha).
Para começar do zero, apague o volume (`docker compose down -v`) ou a pasta `server/data`. Para subir sem os exemplos, use `SEED=false`.

### Testes da API
```
cd server && npm test
```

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
