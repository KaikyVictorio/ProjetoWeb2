// Teste ponta a ponta SEM Docker: sobe gateway + 5 serviços como processos e confere o fluxo real
// (gateway -> serviços -> bancos), incluindo a limpeza de dados quando conta/obra são apagadas.
// Uso: PG_URL_BASE=postgres://estante:estante@localhost:5432 node scripts/e2e.mjs
// E2E_PRODUCAO=1 imita as imagens `prod`: copia cada serviço, instala com `npm ci --omit=dev` e sobe com
// NODE_ENV=production (tokens obrigatórios). Assim aparece dependência de produção faltando em "devDependencies".
// Precisa de: um Postgres, e `npm ci` já rodado em server, gateway e services/*.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const { Client } = createRequire(import.meta.url)("../server/node_modules/pg");
const BASE = process.env.PG_URL_BASE || "postgres://estante:estante@localhost:5432";
const P = { gateway: 3900, server: 3901, catalogo: 4901, social: 4902, favoritos: 4903, wishlist: 4904 };
const G = `http://127.0.0.1:${P.gateway}`;
const PRODUCAO = process.env.E2E_PRODUCAO === "1";
const comum = {
  ...process.env,
  NODE_ENV: PRODUCAO ? "production" : "development",
  JWT_SECRET: "e2e-segredo-jwt-bem-longo-123",
  INTERNAL_TOKEN: "e2e-token-interno-bem-longo-456",
};
const RAIZ = path.resolve(import.meta.dirname, "..");
const TMP = PRODUCAO ? fs.mkdtempSync(path.join(os.tmpdir(), "e2e-prod-")) : "";

// Copia o serviço sem node_modules e instala só as dependências de produção
function prepararProducao(dir) {
  const destino = path.join(TMP, dir);
  fs.cpSync(path.join(RAIZ, dir), destino, { recursive: true, filter: (src) => !src.includes("node_modules") });
  execFileSync("npm", ["ci", "--omit=dev", "--silent"], { cwd: destino, stdio: "inherit" });
  return destino;
}
const filhos = [];

async function recriarBanco(nome) {
  const c = new Client({ connectionString: `${BASE}/postgres` });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS ${nome} WITH (FORCE)`);
  await c.query(`CREATE DATABASE ${nome}`);
  await c.end();
}

function subir(nome, dir, env) {
  const p = spawn("node", ["src/index.js"], { cwd: PRODUCAO ? prepararProducao(dir) : dir, env: { ...comum, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  p.stdout.on("data", () => {});
  p.stderr.on("data", (d) => process.env.E2E_VERBOSO && process.stderr.write(`[${nome}] ${d}`));
  filhos.push(p);
}

async function esperar(url, tentativas = 60) {
  for (let i = 0; i < tentativas; i++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`não respondeu: ${url}`);
}

const chamar = async (metodo, caminho, { token, corpo } = {}) => {
  const r = await fetch(`${G}${caminho}`, {
    method: metodo,
    headers: { ...(corpo ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  return { status: r.status, json: texto ? JSON.parse(texto) : null };
};
const contar = async (banco, sql, params) => {
  const c = new Client({ connectionString: `${BASE}/${banco}` });
  await c.connect();
  const { rows } = await c.query(sql, params);
  await c.end();
  return Number(rows[0].n);
};
async function ate(fn, ms = 5000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 200)); }
  return false;
}

let falhou = false;
try {
  for (const b of ["e2e_estante", "e2e_social", "e2e_favoritos", "e2e_wishlist"]) await recriarBanco(b);
  const url = (b) => `${BASE}/${b}`;
  const interno = { LEGADO_URL: `http://127.0.0.1:${P.server}` };

  subir("server", "server", { PORT: P.server, DATABASE_URL: url("e2e_estante"), SEED: "true",
    SOCIAL_URL: `http://127.0.0.1:${P.social}`, FAVORITOS_URL: `http://127.0.0.1:${P.favoritos}`, WISHLIST_URL: `http://127.0.0.1:${P.wishlist}` });
  subir("social", "services/social", { PORT: P.social, DATABASE_URL: url("e2e_social"), ...interno });
  subir("favoritos", "services/favoritos", { PORT: P.favoritos, DATABASE_URL: url("e2e_favoritos"), ...interno });
  subir("wishlist", "services/wishlist", { PORT: P.wishlist, DATABASE_URL: url("e2e_wishlist"), ...interno });
  subir("catalogo", "services/catalogo", { PORT: P.catalogo });
  subir("gateway", "gateway", { PORT: P.gateway,
    CATALOGO_URL: `http://127.0.0.1:${P.catalogo}`, SOCIAL_URL: `http://127.0.0.1:${P.social}`,
    FAVORITOS_URL: `http://127.0.0.1:${P.favoritos}`, WISHLIST_URL: `http://127.0.0.1:${P.wishlist}`, LEGADO_URL: `http://127.0.0.1:${P.server}` });

  await Promise.all(Object.entries(P).map(([n, p]) => esperar(`http://127.0.0.1:${p}${n === "server" ? "/api/health" : "/health"}`)));
  console.log(`ok  todos os serviços no ar${PRODUCAO ? " (modo produção, só dependências de produção)" : ""}`);

  const cad = (n) => chamar("POST", "/api/auth/cadastro", { corpo: { nome: `Pessoa ${n}`, nome_usuario: `e2e${n}${Date.now() % 100000}`, email: `e2e${n}${Date.now()}@x.com`, senha: "123456" } });
  const a = await cad("a"), b = await cad("b");
  assert.equal(a.status, 201); assert.equal(b.status, 201);
  const [ta, tb, ia, ib] = [a.json.token, b.json.token, a.json.usuario.id, b.json.usuario.id];
  console.log("ok  cadastro via gateway -> server");

  assert.equal((await chamar("POST", "/api/me/favoritos", { token: ta, corpo: { obraId: 1 } })).status < 300, true);
  assert.equal((await chamar("POST", "/api/me/wishlist", { token: ta, corpo: { obraId: 2 } })).status < 300, true);
  assert.equal((await chamar("POST", `/api/usuarios/${ib}/seguir`, { token: ta })).status < 300, true);
  const fav = await chamar("GET", `/api/usuarios/${ia}/favoritos`);
  assert.equal(fav.status, 200); assert.equal(fav.json.livro.length + fav.json.serie.length + fav.json.jogo.length, 1);
  const seg = await chamar("GET", `/api/usuarios/${ib}/seguidores`);
  assert.equal(seg.status, 200);
  const perfil = await chamar("GET", `/api/usuarios/${ib}`, { token: ta });
  assert.equal(perfil.json.usuario?.seguidores ?? perfil.json.seguidores, 1);
  console.log("ok  favoritos, wishlist e seguir via gateway; perfil traz contagem do serviço social");

  assert.equal((await chamar("GET", "/api/interno/seguidores")).status, 404);
  const cat = await chamar("GET", "/api/catalogo/health");
  assert.equal(cat.json.servico, "catalogo");
  console.log("ok  /api/interno bloqueado; catálogo acessível pelo gateway");

  // RN de limpeza: obra apagada some das marcas
  const obra = await chamar("POST", "/api/obras", { token: tb, corpo: { titulo: "Obra E2E", categoria: "livro", ano: 2000, autor: "X", generos: ["Teste"] } });
  assert.equal(obra.status, 201, JSON.stringify(obra.json));
  const idObra = obra.json.id;
  await chamar("POST", "/api/me/favoritos", { token: tb, corpo: { obraId: idObra } });
  await chamar("POST", "/api/me/wishlist", { token: tb, corpo: { obraId: idObra } });
  assert.equal(await contar("e2e_favoritos", "SELECT COUNT(*) n FROM favoritos WHERE obra_id=$1", [idObra]), 1);
  assert.equal((await chamar("DELETE", `/api/obras/${idObra}`, { token: tb })).status, 204);
  assert.ok(await ate(async () => (await contar("e2e_favoritos", "SELECT COUNT(*) n FROM favoritos WHERE obra_id=$1", [idObra])) === 0
    && (await contar("e2e_wishlist", "SELECT COUNT(*) n FROM wishlist WHERE obra_id=$1", [idObra])) === 0), "marcas da obra não foram removidas");
  console.log("ok  obra apagada -> favoritos e wishlist limpos");

  // RN de limpeza: conta apagada some de todos os bancos
  assert.equal((await chamar("DELETE", "/api/usuarios/me", { token: ta })).status, 204);
  assert.ok(await ate(async () =>
    (await contar("e2e_favoritos", "SELECT COUNT(*) n FROM favoritos WHERE usuario_id=$1", [ia])) === 0 &&
    (await contar("e2e_wishlist", "SELECT COUNT(*) n FROM wishlist WHERE usuario_id=$1", [ia])) === 0 &&
    (await contar("e2e_social", "SELECT COUNT(*) n FROM seguidores WHERE seguidor_id=$1 OR seguido_id=$1", [ia])) === 0), "dados da conta não foram removidos");
  console.log("ok  conta apagada -> social, favoritos e wishlist limpos");

  // Painel admin: o admin apaga usuário e obra de outras pessoas e os três bancos são limpos
  const c = await cad("c");
  const [tc, ic] = [c.json.token, c.json.usuario.id];
  assert.equal((await chamar("GET", "/api/admin/resumo", { token: tc })).status, 403);

  const banco = new Client({ connectionString: `${BASE}/e2e_estante` });
  await banco.connect();
  await banco.query("UPDATE usuarios SET papel = 'admin' WHERE id = $1", [ib]); // B vira admin
  await banco.end();
  const resumo = await chamar("GET", "/api/admin/resumo", { token: tb });
  assert.equal(resumo.status, 200);
  console.log("ok  /api/admin passa pelo gateway e exige papel admin (403 para usuário comum)");

  await chamar("POST", "/api/me/favoritos", { token: tc, corpo: { obraId: 1 } });
  await chamar("POST", "/api/me/wishlist", { token: tc, corpo: { obraId: 2 } });
  await chamar("POST", `/api/usuarios/${ib}/seguir`, { token: tc });
  assert.equal(await contar("e2e_social", "SELECT COUNT(*) n FROM seguidores WHERE seguidor_id=$1", [ic]), 1);

  assert.equal((await chamar("DELETE", `/api/admin/usuarios/${ic}`, { token: tb })).status, 204);
  assert.ok(await ate(async () =>
    (await contar("e2e_favoritos", "SELECT COUNT(*) n FROM favoritos WHERE usuario_id=$1", [ic])) === 0 &&
    (await contar("e2e_wishlist", "SELECT COUNT(*) n FROM wishlist WHERE usuario_id=$1", [ic])) === 0 &&
    (await contar("e2e_social", "SELECT COUNT(*) n FROM seguidores WHERE seguidor_id=$1 OR seguido_id=$1", [ic])) === 0), "admin: dados do usuário não foram removidos");
  console.log("ok  admin apagou usuário -> social, favoritos e wishlist limpos");

  const obra2 = await chamar("POST", "/api/obras", { token: tb, corpo: { titulo: "Obra do admin E2E", categoria: "jogo", ano: 2010, autor: "Y", generos: ["Teste"] } });
  const idObra2 = obra2.json.id;
  await chamar("POST", "/api/me/favoritos", { token: tb, corpo: { obraId: idObra2 } });
  await chamar("POST", "/api/me/wishlist", { token: tb, corpo: { obraId: idObra2 } });
  assert.equal((await chamar("DELETE", `/api/admin/obras/${idObra2}`, { token: tb })).status, 204);
  assert.ok(await ate(async () =>
    (await contar("e2e_favoritos", "SELECT COUNT(*) n FROM favoritos WHERE obra_id=$1", [idObra2])) === 0 &&
    (await contar("e2e_wishlist", "SELECT COUNT(*) n FROM wishlist WHERE obra_id=$1", [idObra2])) === 0), "admin: marcas da obra não foram removidas");
  const aud = await chamar("GET", "/api/admin/auditoria", { token: tb });
  assert.equal(aud.json.itens.length, 2);
  console.log("ok  admin apagou obra -> favoritos e wishlist limpos; auditoria registrou as 2 ações");
  console.log("\nE2E: tudo certo");
} catch (e) {
  falhou = true;
  console.error("\nE2E FALHOU:", e.message);
} finally {
  filhos.forEach((p) => p.kill());
  if (TMP) fs.rmSync(TMP, { recursive: true, force: true });
  process.exit(falhou ? 1 : 0);
}
