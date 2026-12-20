// Teste de integração: sobe a API com banco em memória e percorre os CRUDs.
// Rodar com: npm test
process.env.NODE_ENV = "test";
process.env.SEED = "false";
process.env.JWT_SECRET = "teste";

import http from "node:http";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const { pool } = await import("../src/db.js");
const { popularSeVazio } = await import("../src/seed.js");
const { app } = await import("../src/index.js");

let servidor;
let base;

before(async () => {
  await pool.query(
    "TRUNCATE usuarios, auditoria_admin, obras, logs, notas, favoritos, wishlist, rotacao, notas_rotacao, listas, lista_obras, seguidores RESTART IDENTITY CASCADE"
  );
  await popularSeVazio();
  await new Promise((ok) => {
    servidor = app.listen(0, ok);
  });
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(async () => {
  await new Promise((ok) => servidor.close(ok));
  for (const s of servicosFalsos) s.close();
  await pool.end();
});

// Serviços falsos de favoritos e wishlist (os de verdade ficam em services/ e têm testes próprios).
// Guardam em `chamadas` o que o monólito pediu, para conferir os avisos de obra/conta apagada.
const servicosFalsos = [];
const chamadas = [];
async function subirServicoFalso(nome, variavelUrl, { tem, recentes }) {
  const s = http.createServer((req, res) => {
    const resposta = (status, corpo) => {
      res.writeHead(status, corpo ? { "Content-Type": "application/json" } : {});
      res.end(corpo ? JSON.stringify(corpo) : undefined);
    };
    if (req.headers["x-token-interno"] !== "token-interno-dev") return resposta(401, {});
    chamadas.push(`${nome} ${req.method} ${req.url}`);
    const [, , rota, a, b] = req.url.split("?")[0].split("/");
    if (req.method === "GET" && rota === "tem") return resposta(200, { tem: tem(Number(a), Number(b)) });
    if (req.method === "GET" && rota === "recentes") return resposta(200, { obraIds: recentes });
    if (req.method === "DELETE") return resposta(204);
    resposta(404, {});
  });
  await new Promise((ok) => s.listen(0, ok));
  servicosFalsos.push(s);
  process.env[variavelUrl] = `http://127.0.0.1:${s.address().port}`;
}

async function api(metodo, caminho, corpo, token) {
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers: {
      ...(corpo ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await resposta.text();
  return { status: resposta.status, corpo: texto ? JSON.parse(texto) : null };
}

const estado = {};

test("cadastro valida, cria e bloqueia duplicados", async () => {
  assert.equal((await api("POST", "/auth/cadastro", { nome_usuario: "AB", email: "x", senha: "1" })).status, 400);

  const r = await api("POST", "/auth/cadastro", { nome_usuario: "maria", email: "maria@email.com", senha: "segredo1" });
  assert.equal(r.status, 201);
  assert.ok(r.corpo.token);
  assert.equal(r.corpo.usuario.usuario, "maria");
  assert.equal(r.corpo.usuario.senha_hash, undefined);
  estado.token = r.corpo.token;
  estado.eu = r.corpo.usuario.id;

  const dup = await api("POST", "/auth/cadastro", { nome_usuario: "maria", email: "outro@email.com", senha: "segredo1" });
  assert.equal(dup.status, 409);
  const dupEmail = await api("POST", "/auth/cadastro", { nome_usuario: "maria2", email: "MARIA@email.com", senha: "segredo1" });
  assert.equal(dupEmail.status, 409);
});

test("login certo, errado e /me", async () => {
  assert.equal((await api("POST", "/auth/login", { email: "maria@email.com", senha: "errada" })).status, 401);
  const r = await api("POST", "/auth/login", { email: "maria@email.com", senha: "segredo1" });
  assert.equal(r.status, 200);
  const me = await api("GET", "/auth/me", null, r.corpo.token);
  assert.equal(me.corpo.usuario.email, "maria@email.com");
  assert.equal((await api("GET", "/auth/me")).status, 401);
});

test("seed: login da Ana funciona e há obras", async () => {
  const r = await api("POST", "/auth/login", { email: "ana@email.com", senha: "123456" });
  assert.equal(r.status, 200);
  estado.ana = r.corpo.usuario.id;
  estado.tokenAna = r.corpo.token;
  const obras = await api("GET", "/obras?q=balatro");
  assert.equal(obras.corpo.length, 1);
  assert.equal(obras.corpo[0].categoria, "jogo");
});

test("obras: busca por ids (usada pelos serviços de favoritos e wishlist)", async () => {
  const todas = (await api("GET", "/obras?limite=3")).corpo;
  const ids = todas.map((o) => o.id);
  const porIds = await api("GET", `/obras?ids=${ids.join(",")},99999,abc,${ids[0]}`);
  assert.deepEqual(porIds.corpo.map((o) => o.id).sort((a, b) => a - b), [...ids].sort((a, b) => a - b));
  assert.ok(["livro", "serie", "jogo"].includes(porIds.corpo[0].categoria));
  assert.deepEqual((await api("GET", "/obras?ids=abc")).corpo, []);
});

test("obras: CRUD com permissão de dono", async () => {
  assert.equal((await api("POST", "/obras", { titulo: "X", categoria: "jogo" })).status, 401);
  assert.equal((await api("POST", "/obras", { titulo: "", categoria: "jogo" }, estado.token)).status, 400);
  assert.equal((await api("POST", "/obras", { titulo: "X", categoria: "filme" }, estado.token)).status, 400);

  const criada = await api("POST", "/obras", {
    titulo: "Minha Obra", categoria: "livro", ano: 2020, autor: "Eu", generos: ["Teste"], sinopse: "Sinopse",
  }, estado.token);
  assert.equal(criada.status, 201);
  estado.obra = criada.corpo.id;
  assert.equal(criada.corpo.criadoPor, estado.eu);

  const lida = await api("GET", `/obras/${estado.obra}`, null, estado.token);
  assert.equal(lida.corpo.titulo, "Minha Obra");
  assert.deepEqual(lida.corpo.minha, { nota: 0, favorito: false, wishlist: false });

  assert.equal((await api("PUT", `/obras/${estado.obra}`, { titulo: "Hack", categoria: "livro" }, estado.tokenAna)).status, 403);
  const editada = await api("PUT", `/obras/${estado.obra}`, { titulo: "Obra Editada", categoria: "livro", ano: 2021 }, estado.token);
  assert.equal(editada.corpo.titulo, "Obra Editada");

  assert.equal((await api("GET", "/obras/99999")).status, 404);
});

test("nota da obra: define, calcula média e remove", async () => {
  const r = await api("PUT", `/obras/${estado.obra}/nota`, { nota: 4.5 }, estado.token);
  assert.equal(r.corpo.media, 4.5);
  await api("PUT", `/obras/${estado.obra}/nota`, { nota: 3.5 }, estado.tokenAna);
  const media = await api("GET", `/obras/${estado.obra}`);
  assert.equal(media.corpo.media, 4);
  assert.equal(media.corpo.totalNotas, 2);
  assert.equal((await api("PUT", `/obras/${estado.obra}/nota`, { nota: 4.3 }, estado.token)).status, 400);
  assert.equal((await api("PUT", `/obras/${estado.obra}/nota`, { nota: 0 }, estado.tokenAna)).corpo.totalNotas, 1);
});

test("logs: criar, listar reviews, editar, excluir", async () => {
  const criado = await api("POST", "/logs", {
    obraId: estado.obra, nota: 5, texto: "Muito bom", spoiler: true, data: "2026-03-10",
  }, estado.token);
  assert.equal(criado.status, 201);
  assert.equal(criado.corpo.tipo, "review");
  assert.equal(criado.corpo.usuario, "maria");
  estado.log = criado.corpo.id;

  const semTexto = await api("POST", "/logs", { obraId: estado.obra, nota: 4 }, estado.token);
  assert.equal(semTexto.corpo.tipo, "terminou");

  const reviews = await api("GET", `/obras/${estado.obra}/reviews`);
  assert.equal(reviews.corpo.total, 1);
  assert.equal(reviews.corpo.itens[0].spoiler, true);

  const feedPerfil = await api("GET", `/usuarios/${estado.eu}/logs`);
  assert.equal(feedPerfil.corpo.length, 2);
  const soReviews = await api("GET", `/usuarios/${estado.eu}/logs?apenasReviews=1`);
  assert.equal(soReviews.corpo.length, 1);

  assert.equal((await api("PUT", `/logs/${estado.log}`, { texto: "hack" }, estado.tokenAna)).status, 403);
  const editado = await api("PUT", `/logs/${estado.log}`, { nota: 3, texto: "Mudei de ideia" }, estado.token);
  assert.equal(editado.corpo.texto, "Mudei de ideia");
  assert.equal(editado.corpo.nota, 3);
  assert.equal(editado.corpo.data, "2026-03-10");

  assert.equal((await api("POST", "/logs", { obraId: 99999 }, estado.token)).status, 404);
  assert.equal((await api("POST", "/logs", { obraId: estado.obra, nota: 9 }, estado.token)).status, 400);

  assert.equal((await api("DELETE", `/logs/${semTexto.corpo.id}`, null, estado.token)).status, 204);
  assert.equal((await api("DELETE", `/logs/${semTexto.corpo.id}`, null, estado.token)).status, 404);
});

test("rotação: adicionar, limite e remover", async () => {
  const add = (obraId) => api("POST", "/me/rotacao", { obraId }, estado.token);
  const jogos = (await api("GET", "/obras?categoria=jogo")).corpo;

  assert.equal((await add(jogos[0].id)).status, 201);
  assert.equal((await add(jogos[0].id)).status, 201); // idempotente
  assert.equal((await add(99999)).status, 404);

  // limite de 4 na rotação
  for (const j of jogos.slice(1, 4)) assert.equal((await add(j.id)).status, 201);
  const estourou = await add(jogos[4].id);
  assert.equal(estourou.status, 400);
  assert.match(estourou.corpo.mensagem, /4/);
  const resumo = await api("GET", `/usuarios/${estado.eu}/resumo`);
  assert.equal(resumo.corpo.rotacao.jogando.length, 4);

  assert.equal((await api("DELETE", `/me/rotacao/${jogos[0].id}`, null, estado.token)).status, 204);
  assert.equal((await api("POST", "/me/rotacao", { obraId: 1 })).status, 401);

  // favoritos e wishlist agora são dos microsserviços: o monólito não atende mais essas rotas
  assert.equal((await api("POST", "/me/favoritos", { obraId: jogos[0].id }, estado.token)).status, 404);
  assert.equal((await api("GET", `/usuarios/${estado.eu}/wishlist`)).status, 404);
});

test("listas: CRUD e permissão", async () => {
  const jogos = (await api("GET", "/obras?categoria=jogo")).corpo;
  assert.equal((await api("POST", "/listas", { titulo: "" }, estado.token)).status, 400);

  const criada = await api("POST", "/listas", {
    titulo: "Minha lista", descricao: "desc", obraIds: [jogos[0].id, jogos[1].id, jogos[0].id, 99999],
  }, estado.token);
  assert.equal(criada.status, 201);
  assert.deepEqual(criada.corpo.obraIds, [jogos[0].id, jogos[1].id]);
  estado.lista = criada.corpo.id;

  const lida = await api("GET", `/listas/${estado.lista}`);
  assert.equal(lida.corpo.obras.length, 2);
  assert.equal(lida.corpo.autor.usuario, "maria");

  const dela = await api("GET", `/listas?usuario=${estado.eu}`);
  assert.equal(dela.corpo.length, 1);
  assert.ok((await api("GET", "/listas")).corpo.length >= 2);

  assert.equal((await api("PUT", `/listas/${estado.lista}`, { titulo: "hack" }, estado.tokenAna)).status, 403);
  const editada = await api("PUT", `/listas/${estado.lista}`, { titulo: "Renomeada", descricao: "", obraIds: [jogos[2].id] }, estado.token);
  assert.equal(editada.corpo.titulo, "Renomeada");
  assert.deepEqual(editada.corpo.obraIds, [jogos[2].id]);

  assert.equal((await api("DELETE", `/listas/${estado.lista}`, null, estado.tokenAna)).status, 403);
  assert.equal((await api("DELETE", `/listas/${estado.lista}`, null, estado.token)).status, 204);
  assert.equal((await api("GET", `/listas/${estado.lista}`)).status, 404);
});

test("listas: múltiplas obras, edição de descrição, prévia com capa e bloqueio de id externo", async () => {
  const todas = (await api("GET", "/obras?limite=50")).corpo;
  const semCapa = todas.find((o) => !o.imagem);
  const comCapa = todas.filter((o) => o.imagem).slice(0, 3);
  assert.ok(semCapa && comCapa.length === 3);

  assert.equal(
    (await api("POST", "/listas", { titulo: "Externa", obraIds: ["ol:OL123W"] }, estado.token)).status,
    400
  );

  const criada = await api("POST", "/listas", {
    titulo: "Várias obras",
    descricao: "Descrição inicial com acentuação: café, ação.",
    obraIds: [semCapa.id, comCapa[0].id, comCapa[1].id],
  }, estado.token);
  assert.equal(criada.status, 201);
  assert.equal(criada.corpo.total, 3);
  assert.deepEqual(criada.corpo.obraIds, [semCapa.id, comCapa[0].id, comCapa[1].id]);

  const listagem = await api("GET", `/listas?usuario=${estado.eu}`);
  const card = listagem.corpo.find((l) => l.id === criada.corpo.id);
  assert.equal(card.total, 3);
  assert.ok(card.obras[0].imagem);
  assert.ok(card.obras[1].imagem);

  const editada = await api("PUT", `/listas/${criada.corpo.id}`, {
    titulo: "Várias obras",
    descricao: "Descrição editada: coração & maçã!",
    obraIds: [semCapa.id, comCapa[0].id, comCapa[1].id, comCapa[2].id],
  }, estado.token);
  assert.equal(editada.status, 200);
  assert.equal(editada.corpo.total, 4);
  assert.equal(editada.corpo.descricao, "Descrição editada: coração & maçã!");
  assert.deepEqual(editada.corpo.obraIds, [semCapa.id, comCapa[0].id, comCapa[1].id, comCapa[2].id]);

  const limpa = await api("PUT", `/listas/${criada.corpo.id}`, {
    titulo: "Várias obras",
    descricao: "   ",
    obraIds: editada.corpo.obraIds,
  }, estado.token);
  assert.equal(limpa.status, 200);
  assert.equal(limpa.corpo.descricao, "");
  assert.equal(limpa.corpo.total, 4);

  const relida = await api("GET", `/listas/${criada.corpo.id}`);
  assert.equal(relida.status, 200);
  assert.equal(relida.corpo.total, 4);
  assert.equal(relida.corpo.descricao, "");

  await api("DELETE", `/listas/${criada.corpo.id}`, null, estado.token);
});

test("usuários: busca, perfil, ids, editar e resumo da Ana", async () => {
  const busca = await api("GET", "/usuarios?q=souza");
  assert.equal(busca.corpo.length, 1);

  // seguidores/seguindo/euSigo vêm do serviço social; sem ele o perfil abre com zeros
  const perfil = await api("GET", `/usuarios/${estado.ana}`, null, estado.token);
  assert.equal(perfil.status, 200);
  assert.equal(perfil.corpo.seguidores, 0);
  assert.equal(perfil.corpo.euSigo, false);
  assert.equal(perfil.corpo.email, undefined);

  // busca por ids (usada pelo serviço social)
  const porIds = await api("GET", `/usuarios?ids=${estado.ana},${estado.eu},99999,abc`);
  assert.deepEqual(porIds.corpo.map((u) => u.id).sort(), [estado.ana, estado.eu].sort());
  assert.equal(porIds.corpo[0].email, undefined);
  assert.deepEqual((await api("GET", "/usuarios?ids=abc")).corpo, []);

  // rota interna exige o token entre serviços
  assert.equal((await api("GET", "/interno/seguidores")).status, 401);
  const interno = await fetch(`${base}/interno/seguidores`, { headers: { "x-token-interno": "token-interno-dev" } });
  assert.equal(interno.status, 200);
  assert.equal((await interno.json()).length, 5);

  // exportações para a importação inicial dos serviços de favoritos e wishlist (dados do seed da Ana)
  assert.equal((await api("GET", "/interno/favoritos")).status, 401);
  assert.equal((await api("GET", "/interno/wishlist")).status, 401);
  const cabecalho = { headers: { "x-token-interno": "token-interno-dev" } };
  const favs = await (await fetch(`${base}/interno/favoritos`, cabecalho)).json();
  assert.equal(favs.length, 8);
  assert.deepEqual(Object.keys(favs[0]).sort(), ["criado_em", "obra_id", "usuario_id"]);
  assert.ok(favs.every((f) => f.usuario_id === estado.ana));
  assert.equal((await (await fetch(`${base}/interno/wishlist`, cabecalho)).json()).length, 3);

  const edit = await api("PUT", "/usuarios/me", {
    nome: "Maria Souza", bio: "oi", foto: "", infos: [{ rotulo: "idade", valor: "22" }, { rotulo: "", valor: "x" }],
  }, estado.token);
  assert.equal(edit.corpo.usuario.nome, "Maria Souza");
  assert.equal(edit.corpo.usuario.infos.length, 1);

  const resumo = await api("GET", `/usuarios/${estado.ana}/resumo`);
  assert.equal(resumo.corpo.rotacao.assistindo.length, 4);
  assert.equal(resumo.corpo.atividade.length, 3);
  assert.deepEqual(resumo.corpo.fila, []); // serviço de wishlist fora do ar: fila vazia, o resto abre
  assert.equal(resumo.corpo.estatisticas.length, 3);
  assert.ok(resumo.corpo.estatisticas.every((e) => e.total >= e.ano));

  const acervo = await api("GET", `/usuarios/${estado.ana}/acervo`);
  assert.equal(acervo.corpo.length, 8);
  assert.equal((await api("GET", "/usuarios/99999")).status, 404);
});

test("feed da comunidade", async () => {
  const feed = await api("GET", "/logs/feed?limite=5");
  assert.equal(feed.corpo.length, 5);
});

test("home: reviews recentes, atividade de amigos e listas recentes", async () => {
  const reviews = await api("GET", "/logs/reviews-recentes?limite=3");
  assert.equal(reviews.status, 200);
  assert.equal(reviews.corpo.length, 3);
  for (const r of reviews.corpo) {
    assert.ok(r.texto && r.texto.length > 0);
    assert.deepEqual(Object.keys(r.usuario).sort(), ["foto", "id", "nome", "usuario"]);
    assert.deepEqual(Object.keys(r.obra).sort(), ["ano", "capa", "id", "tipo", "titulo"]);
  }

  // atividade de amigos exige login
  assert.equal((await api("GET", "/logs/amigos")).status, 401);

  // Ana segue anasouza e bruno (via tabela seguidores no seed; fallback quando serviço social está fora)
  const amigos = await api("GET", "/logs/amigos?limite=10", null, estado.tokenAna);
  assert.equal(amigos.status, 200);
  assert.ok(amigos.corpo.length >= 2);
  assert.ok(amigos.corpo.every((a) => ["anasouza", "brunolima"].includes(a.usuario.usuario)));
  assert.deepEqual(Object.keys(amigos.corpo[0].usuario).sort(), ["foto", "id", "nome", "usuario"]);
  assert.deepEqual(Object.keys(amigos.corpo[0].obra).sort(), ["ano", "capa", "id", "tipo", "titulo"]);

  // listas recentes públicas com limite 3
  const listas = await api("GET", "/listas?limite=3");
  assert.equal(listas.status, 200);
  assert.equal(listas.corpo.length, 3);
  assert.ok(typeof listas.corpo[0].total === "number");
});

test("atividade de amigos unificada: 4 tipos, filtro de 2 meses e auth", async () => {
  assert.equal((await api("GET", "/usuarios/me/atividade-amigos")).status, 401);

  const brunoLogin = await api("POST", "/auth/login", { email: "brunolima@email.com", senha: "123456" });
  assert.equal(brunoLogin.status, 200);
  const tokenBruno = brunoLogin.corpo.token;
  const obra = (await api("GET", "/obras?limite=1")).corpo[0];
  const hoje = new Date().toISOString().slice(0, 10);

  // Cria 1 log sem nota (finalizou), 1 log com nota (finalizou + avaliacao), 1 lista e 1 item na rotação
  const logSimples = await api("POST", "/logs", { obraId: obra.id, nota: 0, data: hoje }, tokenBruno);
  const logNota = await api("POST", "/logs", { obraId: obra.id, nota: 4.5, data: hoje }, tokenBruno);
  const lista = await api("POST", "/listas", { titulo: "Lista teste amigos", obraIds: [obra.id] }, tokenBruno);
  const rot = await api("POST", "/me/rotacao", { obraId: obra.id }, tokenBruno);
  assert.equal(logSimples.status, 201);
  assert.equal(logNota.status, 201);
  assert.equal(lista.status, 201);
  assert.equal(rot.status, 201);

  try {
    const res = await api("GET", "/usuarios/me/atividade-amigos?limite=10", null, estado.tokenAna);
    assert.equal(res.status, 200);
    const tipos = new Set(res.corpo.map((i) => i.tipo));
    assert.ok(tipos.has("finalizou"), "deve incluir finalizou");
    assert.ok(tipos.has("avaliacao"), "deve incluir avaliacao");
    assert.ok(tipos.has("lista"), "deve incluir lista");
    assert.ok(tipos.has("rotacao"), "deve incluir rotacao");

    const ids = new Set(res.corpo.map((i) => i.id));
    assert.equal(ids.size, res.corpo.length, "ids devem ser únicos entre tipos");
    assert.ok(res.corpo.every((i) => ["anasouza", "brunolima"].includes(i.usuario.usuario)));

    const aval = res.corpo.find((i) => i.id === `avaliacao-${logNota.corpo.id}`);
    assert.equal(aval.nota, 4.5);
    assert.deepEqual(Object.keys(aval.usuario).sort(), ["foto", "id", "nome", "usuario"]);
    assert.deepEqual(Object.keys(aval.obra).sort(), ["capa", "id", "tipo", "titulo"]);

    const li = res.corpo.find((i) => i.id === `lista-${lista.corpo.id}`);
    assert.equal(li.lista.titulo, "Lista teste amigos");
    assert.equal(li.obra, undefined);
  } finally {
    await api("DELETE", `/logs/${logSimples.corpo.id}`, null, tokenBruno);
    await api("DELETE", `/logs/${logNota.corpo.id}`, null, tokenBruno);
    await api("DELETE", `/listas/${lista.corpo.id}`, null, tokenBruno);
    await api("DELETE", `/me/rotacao/${obra.id}`, null, tokenBruno);
  }
});

test("integração com os serviços de favoritos e wishlist", async () => {
  const jogos = (await api("GET", "/obras?categoria=jogo")).corpo;
  const [primeiro, segundo, apagada] = [jogos[0].id, jogos[1].id, 99999];
  // a fila vem do serviço: ids na ordem em que ele devolve; obra que não existe mais é descartada
  await subirServicoFalso("favoritos", "FAVORITOS_URL", { tem: (u, o) => u === estado.eu && o === estado.obra, recentes: [] });
  await subirServicoFalso("wishlist", "WISHLIST_URL", {
    tem: (u, o) => u === estado.eu && o === estado.obra,
    recentes: [segundo, apagada, primeiro],
  });

  const obra = await api("GET", `/obras/${estado.obra}`, null, estado.token);
  assert.deepEqual([obra.corpo.minha.favorito, obra.corpo.minha.wishlist], [true, true]);
  assert.equal(typeof obra.corpo.minha.nota, "number"); // a nota continua vindo do próprio monólito
  const outra = await api("GET", `/obras/${primeiro}`, null, estado.token);
  assert.deepEqual([outra.corpo.minha.favorito, outra.corpo.minha.wishlist], [false, false]);
  assert.equal((await api("GET", `/obras/${estado.obra}`)).corpo.minha, undefined); // anônimo não tem "minha"

  const resumo = await api("GET", `/usuarios/${estado.eu}/resumo`);
  assert.deepEqual(resumo.corpo.fila.map((o) => o.id), [segundo, primeiro]);
  assert.deepEqual(Object.keys(resumo.corpo.fila[0]).sort(), ["ano", "categoria", "id", "imagem", "titulo"]);
});

test("notas da rotação: regras de dono, rotação, limite, texto e remoção em cascata", async () => {
  const jogos = (await api("GET", "/obras?categoria=jogo")).corpo;
  const livros = (await api("GET", "/obras?categoria=livro")).corpo;

  assert.equal((await api("GET", "/usuarios/99999/notas-rotacao")).status, 404);
  assert.deepEqual((await api("GET", `/usuarios/${estado.eu}/notas-rotacao`)).corpo, []);

  assert.equal((await api("POST", "/notas-rotacao", { obraId: jogos[0].id, texto: "Oi" })).status, 401);

  for (const j of jogos) {
    await api("DELETE", `/me/rotacao/${j.id}`, null, estado.token);
  }
  for (const j of jogos.slice(0, 4)) {
    assert.equal((await api("POST", "/me/rotacao", { obraId: j.id }, estado.token)).status, 201);
  }
  assert.equal((await api("POST", "/me/rotacao", { obraId: livros[0].id }, estado.token)).status, 201);

  const resumo = await api("GET", `/usuarios/${estado.eu}/resumo`);
  const jogoResumo = resumo.corpo.rotacao.jogando.find((o) => o.id === jogos[0].id);
  assert.equal(jogoResumo.tipo, "jogo");
  assert.equal(jogoResumo.ano, jogos[0].ano);

  assert.equal((await api("POST", "/notas-rotacao", { obraId: jogos[4].id, texto: "Fora" }, estado.token)).status, 400);
  assert.equal((await api("POST", "/notas-rotacao", { obraId: jogos[0].id, texto: "   " }, estado.token)).status, 400);
  assert.equal((await api("POST", "/notas-rotacao", { obraId: jogos[0].id, texto: "a".repeat(201) }, estado.token)).status, 400);

  const criada = await api("POST", "/notas-rotacao", { obraId: jogos[0].id, texto: "  Muito bom!  " }, estado.token);
  assert.equal(criada.status, 201);
  assert.equal(criada.corpo.texto, "Muito bom!");
  assert.equal(criada.corpo.usuario, "maria");
  assert.deepEqual(Object.keys(criada.corpo.obra).sort(), ["ano", "id", "tipo", "titulo"]);
  assert.equal(criada.corpo.obra.tipo, "jogo");
  assert.equal(criada.corpo.obra.ano, jogos[0].ano);

  const duplicada = await api("POST", "/notas-rotacao", { obraId: jogos[0].id, texto: "De novo" }, estado.token);
  assert.equal(duplicada.status, 400);

  for (const j of jogos.slice(1, 4)) {
    const r = await api("POST", "/notas-rotacao", { obraId: j.id, texto: `Jogando ${j.titulo}` }, estado.token);
    assert.equal(r.status, 201);
  }

  await pool.query("INSERT INTO rotacao (usuario_id, obra_id) VALUES ($1, $2)", [estado.eu, jogos[4].id]);
  const quinta = await api("POST", "/notas-rotacao", { obraId: jogos[4].id, texto: "Quinta nota" }, estado.token);
  assert.equal(quinta.status, 400);
  assert.match(quinta.corpo.mensagem, /4/);

  const emOutraCat = await api("POST", "/notas-rotacao", { obraId: livros[0].id, texto: "Ótimo livro" }, estado.token);
  assert.equal(emOutraCat.status, 201);

  const listaPublica = await api("GET", `/usuarios/${estado.eu}/notas-rotacao`);
  assert.equal(listaPublica.status, 200);
  assert.equal(listaPublica.corpo.length, 5);

  const notaId = criada.corpo.id;
  assert.equal((await api("PUT", `/notas-rotacao/${notaId}`, { texto: "sem login" })).status, 401);
  assert.equal((await api("PUT", `/notas-rotacao/${notaId}`, { texto: "hack" }, estado.tokenAna)).status, 403);
  assert.equal((await api("PUT", `/notas-rotacao/${notaId}`, { texto: "   " }, estado.token)).status, 400);
  assert.equal((await api("PUT", `/notas-rotacao/${notaId}`, { texto: "b".repeat(201) }, estado.token)).status, 400);

  const editada = await api("PUT", `/notas-rotacao/${notaId}`, { texto: "  Atualizado!  " }, estado.token);
  assert.equal(editada.status, 200);
  assert.equal(editada.corpo.texto, "Atualizado!");

  assert.equal((await api("DELETE", `/notas-rotacao/${notaId}`)).status, 401);
  assert.equal((await api("DELETE", `/notas-rotacao/${notaId}`, null, estado.tokenAna)).status, 403);
  assert.equal((await api("DELETE", `/notas-rotacao/${notaId}`, null, estado.token)).status, 204);
  assert.equal((await api("DELETE", `/notas-rotacao/${notaId}`, null, estado.token)).status, 404);

  assert.equal((await api("DELETE", `/me/rotacao/${livros[0].id}`, null, estado.token)).status, 204);
  const aposRemoverObra = await api("GET", `/usuarios/${estado.eu}/notas-rotacao`);
  assert.ok(!aposRemoverObra.corpo.some((n) => n.obraId === livros[0].id));

  for (const j of jogos.slice(0, 5)) {
    await api("DELETE", `/me/rotacao/${j.id}`, null, estado.token);
  }
  assert.deepEqual((await api("GET", `/usuarios/${estado.eu}/notas-rotacao`)).corpo, []);
});

test("excluir obra e conta apagam os dados ligados a elas", async () => {
  chamadas.length = 0;
  assert.equal((await api("DELETE", `/obras/${estado.obra}`, null, estado.tokenAna)).status, 403);
  assert.equal((await api("DELETE", `/obras/${estado.obra}`, null, estado.token)).status, 204);
  assert.equal((await api("GET", `/obras/${estado.obra}`)).status, 404);

  assert.equal((await api("DELETE", "/usuarios/me", null, estado.token)).status, 204);
  assert.equal((await api("GET", `/usuarios/${estado.eu}`)).status, 404);
  assert.equal((await api("GET", "/auth/me", null, estado.token)).status, 401);

  // os serviços são avisados (em segundo plano), cada um do que é seu
  await new Promise((ok) => setTimeout(ok, 100));
  for (const nome of ["favoritos", "wishlist"]) {
    assert.ok(chamadas.includes(`${nome} DELETE /interno/obras/${estado.obra}`), `${nome}: aviso de obra apagada`);
    assert.ok(chamadas.includes(`${nome} DELETE /interno/usuarios/${estado.eu}`), `${nome}: aviso de conta apagada`);
  }
});

test("JSON inválido e rota inexistente", async () => {
  const r = await fetch(`${base}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{ruim" });
  assert.equal(r.status, 400);
  assert.equal((await api("GET", "/nao-existe")).status, 404);
});

// ---------- Painel admin ----------
test("admin: só quem tem papel admin entra, e o papel não vem do cadastro", async () => {
  const novo = await api("POST", "/auth/cadastro", { nome_usuario: "chefe", email: "chefe@email.com", senha: "segredo1", papel: "admin" });
  assert.equal(novo.status, 201);
  assert.equal(novo.corpo.usuario.papel, "usuario"); // campo "papel" enviado no corpo é ignorado
  estado.tokenChefe = novo.corpo.token;
  estado.chefe = novo.corpo.usuario.id;

  assert.equal((await api("GET", "/admin/resumo")).status, 401);
  assert.equal((await api("GET", "/admin/resumo", null, estado.tokenChefe)).status, 403);

  await pool.query("UPDATE usuarios SET papel = 'admin' WHERE id = $1", [estado.chefe]);
  const r = await api("GET", "/admin/resumo", null, estado.tokenChefe);
  assert.equal(r.status, 200);
  assert.ok(r.corpo.usuarios >= 3 && r.corpo.admins === 1 && r.corpo.obras > 0);
  assert.equal((await api("GET", "/auth/me", null, estado.tokenChefe)).corpo.usuario.papel, "admin");
});

test("admin: lista e busca usuários (e obras com filtro)", async () => {
  const todos = await api("GET", "/admin/usuarios?limite=2", null, estado.tokenChefe);
  assert.equal(todos.status, 200);
  assert.equal(todos.corpo.itens.length, 2);
  assert.ok(todos.corpo.total >= 3);
  assert.equal(todos.corpo.itens[0].senha_hash, undefined);

  const busca = await api("GET", "/admin/usuarios?q=CHEFE", null, estado.tokenChefe);
  assert.deepEqual(busca.corpo.itens.map((u) => u.usuario), ["chefe"]);

  const jogos = await api("GET", "/admin/obras?categoria=jogo", null, estado.tokenChefe);
  assert.ok(jogos.corpo.itens.length > 0 && jogos.corpo.itens.every((o) => o.categoria === "jogo"));
  assert.equal((await api("GET", "/admin/obras?categoria=xx", null, estado.tokenChefe)).status, 400);
});

test("admin: promover e rebaixar, com as travas de segurança", async () => {
  assert.equal((await api("PATCH", `/admin/usuarios/${estado.chefe}/papel`, { papel: "usuario" }, estado.tokenChefe)).status, 400); // a si mesmo
  assert.equal((await api("PATCH", `/admin/usuarios/${estado.ana}/papel`, { papel: "dono" }, estado.tokenChefe)).status, 400);
  assert.equal((await api("PATCH", "/admin/usuarios/999999/papel", { papel: "admin" }, estado.tokenChefe)).status, 404);

  assert.equal((await api("PATCH", `/admin/usuarios/${estado.ana}/papel`, { papel: "admin" }, estado.tokenChefe)).status, 200);
  assert.equal((await api("GET", "/admin/resumo", null, estado.tokenAna)).status, 200);

  // não dá para apagar outro admin sem rebaixar antes
  assert.equal((await api("DELETE", `/admin/usuarios/${estado.ana}`, null, estado.tokenChefe)).status, 403);
  assert.equal((await api("PATCH", `/admin/usuarios/${estado.ana}/papel`, { papel: "usuario" }, estado.tokenChefe)).status, 200);
  assert.equal((await api("GET", "/admin/resumo", null, estado.tokenAna)).status, 403); // vale na hora
});

test("admin: apagar obra e usuário avisa os serviços e fica na auditoria", async () => {
  const criada = await api("POST", "/obras", { titulo: "Obra do admin", categoria: "livro", ano: 2001, autor: "Z", generos: ["T"] }, estado.tokenAna);
  assert.equal(criada.status, 201);
  const idObra = criada.corpo.id;
  const vitima = await api("POST", "/auth/cadastro", { nome_usuario: "vitima", email: "vitima@email.com", senha: "segredo1" });
  const idVitima = vitima.corpo.usuario.id;

  chamadas.length = 0;
  assert.equal((await api("DELETE", `/admin/obras/${idObra}`, null, estado.tokenAna)).status, 403); // não-admin
  assert.equal((await api("DELETE", `/admin/obras/${idObra}`, null, estado.tokenChefe)).status, 204);
  assert.equal((await api("GET", `/obras/${idObra}`)).status, 404);
  assert.equal((await api("DELETE", `/admin/obras/${idObra}`, null, estado.tokenChefe)).status, 404);

  assert.equal((await api("DELETE", `/admin/usuarios/${estado.chefe}`, null, estado.tokenChefe)).status, 400); // a si mesmo
  assert.equal((await api("DELETE", `/admin/usuarios/${idVitima}`, null, estado.tokenChefe)).status, 204);
  assert.equal((await api("GET", `/usuarios/${idVitima}`)).status, 404);
  assert.equal((await api("GET", "/auth/me", null, vitima.corpo.token)).status, 401);

  await new Promise((ok) => setTimeout(ok, 100));
  for (const nome of ["favoritos", "wishlist"]) {
    assert.ok(chamadas.includes(`${nome} DELETE /interno/obras/${idObra}`), `${nome}: aviso de obra apagada`);
    assert.ok(chamadas.includes(`${nome} DELETE /interno/usuarios/${idVitima}`), `${nome}: aviso de conta apagada`);
  }

  const log = (await api("GET", "/admin/auditoria", null, estado.tokenChefe)).corpo;
  const acoes = log.itens.map((i) => `${i.acao}:${i.alvo_tipo}:${i.alvo_id}`);
  assert.ok(acoes.includes(`apagar:obra:${idObra}`) && acoes.includes(`apagar:usuario:${idVitima}`));
  assert.ok(acoes.includes(`promover:usuario:${estado.ana}`));
  assert.equal(log.itens[0].admin_nome, "chefe");
});

test("ADMIN_EMAILS promove contas existentes ao subir (não no cadastro)", async () => {
  const { inicializarBanco } = await import("../src/db.js");
  const r = await api("POST", "/auth/cadastro", { nome_usuario: "futuro", email: "Futuro@Email.com", senha: "segredo1" });
  process.env.ADMIN_EMAILS = "outro@x.com, futuro@email.com";
  try {
    await inicializarBanco();
  } finally {
    delete process.env.ADMIN_EMAILS;
  }
  assert.equal((await api("GET", "/auth/me", null, r.corpo.token)).corpo.usuario.papel, "admin");
});

// ---------- Fila durável de limpeza ----------
test("limpeza: aviso a serviço fora do ar fica na fila e é reenviado quando ele volta", async () => {
  const { agendarLimpeza, processarPendentes, estadoDaFila, MAX_TENTATIVAS } = await import("../src/limpeza.js");
  await pool.query("DELETE FROM limpezas_pendentes");

  // serviço "fora do ar": porta sem ninguém ouvindo
  const original = process.env.FAVORITOS_URL;
  const morto = http.createServer();
  await new Promise((ok) => morto.listen(0, ok));
  const portaMorta = morto.address().port;
  await new Promise((ok) => morto.close(ok));
  process.env.FAVORITOS_URL = `http://127.0.0.1:${portaMorta}`;

  assert.equal(await agendarLimpeza("favoritos", "/interno/usuarios/777"), false);
  let fila = await pool.query("SELECT * FROM limpezas_pendentes");
  assert.equal(fila.rowCount, 1);
  assert.equal(fila.rows[0].tentativas, 1);
  assert.equal((await estadoDaFila()).pendentes, 1);

  // ainda não venceu: nada é reenviado
  assert.deepEqual(await processarPendentes(), { analisadas: 0, entregues: 0 });

  // serviço volta e o aviso vence: é entregue e sai da fila
  process.env.FAVORITOS_URL = original;
  await pool.query("UPDATE limpezas_pendentes SET proxima_em = NOW()");
  chamadas.length = 0;
  assert.deepEqual(await processarPendentes(), { analisadas: 1, entregues: 1 });
  assert.ok(chamadas.includes("favoritos DELETE /interno/usuarios/777"));
  assert.equal((await pool.query("SELECT 1 FROM limpezas_pendentes")).rowCount, 0);

  // depois de esgotar as tentativas o aviso para de ser reenviado e aparece como "esgotada"
  await pool.query("INSERT INTO limpezas_pendentes (servico, caminho, tentativas) VALUES ('wishlist', '/interno/obras/1', $1)", [MAX_TENTATIVAS]);
  assert.deepEqual(await processarPendentes(), { analisadas: 0, entregues: 0 });
  assert.deepEqual(await estadoDaFila(), { pendentes: 0, esgotadas: 1 });
  const resumo = await api("GET", "/admin/resumo", null, estado.tokenChefe);
  assert.deepEqual(resumo.corpo.limpezas, { pendentes: 0, esgotadas: 1 });

  // o admin pode dar mais uma rodada: com o serviço no ar, o aviso esgotado é entregue
  chamadas.length = 0;
  assert.equal((await api("POST", "/admin/limpezas/reenviar", {}, estado.tokenAna)).status, 403);
  const r = await api("POST", "/admin/limpezas/reenviar", {}, estado.tokenChefe);
  assert.equal(r.status, 200);
  assert.equal(r.corpo.reiniciadas, 1);
  assert.equal(r.corpo.entregues, 1);
  assert.deepEqual(r.corpo.limpezas, { pendentes: 0, esgotadas: 0 });
  assert.ok(chamadas.includes("wishlist DELETE /interno/obras/1"));
  await pool.query("DELETE FROM limpezas_pendentes");
});
