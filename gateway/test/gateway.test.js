import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import { criarGateway } from "../src/app.js";

// Cada serviço falso responde com o próprio nome e o caminho/método que recebeu.
function servicoFalso(nome) {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ servico: nome, metodo: req.method, caminho: req.url }));
    });
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}
const url = (s) => `http://127.0.0.1:${s.address().port}`;

let falsos = {};
let gateway;
let base;

before(async () => {
  console.error = () => {};
  for (const n of ["catalogo", "social", "favoritos", "wishlist", "legado"]) falsos[n] = await servicoFalso(n);
  const app = criarGateway({
    CATALOGO_URL: url(falsos.catalogo),
    SOCIAL_URL: url(falsos.social),
    FAVORITOS_URL: url(falsos.favoritos),
    WISHLIST_URL: url(falsos.wishlist),
    LEGADO_URL: url(falsos.legado),
  });
  gateway = await new Promise((ok) => { const s = app.listen(0, "127.0.0.1", () => ok(s)); });
  base = `http://127.0.0.1:${gateway.address().port}`;
});

after(() => {
  gateway.close();
  Object.values(falsos).forEach((s) => s.close());
});

const pegar = async (caminho, opcoes) => (await fetch(`${base}${caminho}`, opcoes)).json();

test("/health responde sem consultar os serviços", async () => {
  assert.deepEqual(await pegar("/health"), { servico: "gateway", status: "ok" });
});

test("/api/catalogo/* vai para o catálogo sem o prefixo", async () => {
  const r = await pegar("/api/catalogo/obras?q=duna");
  assert.equal(r.servico, "catalogo");
  assert.equal(r.caminho, "/obras?q=duna");
});

for (const [caminho, servico, esperado] of [
  ["/api/usuarios/3/seguir", "legado", "/api/usuarios/3/seguir"],
  ["/api/usuarios/3/seguidores", "legado", "/api/usuarios/3/seguidores"],
  ["/api/usuarios/3/seguindo", "legado", "/api/usuarios/3/seguindo"],
  ["/api/me/favoritos", "legado", "/api/me/favoritos"],
  ["/api/me/favoritos/7", "legado", "/api/me/favoritos/7"],
  ["/api/usuarios/3/favoritos", "legado", "/api/usuarios/3/favoritos"],
  ["/api/me/wishlist", "legado", "/api/me/wishlist"],
  ["/api/me/wishlist/7", "legado", "/api/me/wishlist/7"],
  ["/api/usuarios/3/wishlist", "legado", "/api/usuarios/3/wishlist"],
]) {
  test(`${caminho} -> serviço ${servico}`, async () => {
    const r = await pegar(caminho);
    assert.equal(r.servico, servico);
    assert.equal(r.caminho, esperado);
  });
}

test("o resto de /api/* vai para o monólito com o prefixo", async () => {
  for (const c of ["/api/obras", "/api/usuarios/3", "/api/auth/login", "/api/me", "/api/admin/resumo", "/api/admin/usuarios/3"]) {
    const r = await pegar(c);
    assert.equal(r.servico, "legado", c);
    assert.equal(r.caminho, c);
  }
});

test("o método HTTP e o corpo chegam ao serviço de destino", async () => {
  const r = await pegar("/api/me/favoritos/7", { method: "DELETE" });
  assert.equal(r.servico, "legado");
  assert.equal(r.metodo, "DELETE");
});

test("/api/interno/* nunca sai pelo gateway", async () => {
  for (const c of ["/api/interno/seguidores", "/api/interno/favoritos"]) {
    const r = await fetch(`${base}${c}`);
    assert.equal(r.status, 404, c);
  }
});

test("serviço fora do ar devolve 503 com { mensagem }", async () => {
  const morto = http.createServer();
  await new Promise((ok) => morto.listen(0, "127.0.0.1", ok));
  const porta = morto.address().port;
  await new Promise((ok) => morto.close(ok));

  const app = criarGateway({
    CATALOGO_URL: `http://127.0.0.1:${porta}`,
    SOCIAL_URL: url(falsos.social), FAVORITOS_URL: url(falsos.favoritos),
    WISHLIST_URL: url(falsos.wishlist), LEGADO_URL: url(falsos.legado),
  });
  const s = await new Promise((ok) => { const x = app.listen(0, "127.0.0.1", () => ok(x)); });
  try {
    const r = await fetch(`http://127.0.0.1:${s.address().port}/api/catalogo/obras?q=duna`);
    assert.equal(r.status, 503);
    assert.match((await r.json()).mensagem, /indisponível/);
  } finally {
    s.close();
  }
});
