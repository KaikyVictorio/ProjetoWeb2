import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { criarApp } from "../src/app.js";
import { criarCacheMemoria, criarCacheNulo } from "../src/cache.js";
import jikan from "../src/providers/jikan.js";

function provedorFalso(categoria, nome, { obras = [], falha = false } = {}) {
  const p = {
    categoria,
    nome,
    chamadas: 0,
    disponivel: () => true,
    async buscar() {
      p.chamadas++;
      if (falha) throw new Error("fonte fora do ar");
      return obras;
    },
  };
  return p;
}

async function subir(app) {
  const servidor = await new Promise((ok) => {
    const s = app.listen(0, "127.0.0.1", () => ok(s));
  });
  return { servidor, base: `http://127.0.0.1:${servidor.address().port}` };
}

const obraLivro = { id: "ol:1", titulo: "Duna", categoria: "livro" };
const obraSerie = { id: "tvmaze:1", titulo: "Dune Prophecy", categoria: "serie" };

let ativo;
beforeEach(() => console.error = () => {});
after(() => ativo?.servidor.close());

async function montar(opcoes) {
  ativo?.servidor.close();
  ativo = await subir(criarApp(opcoes));
  return ativo.base;
}

test("busca curta devolve lista vazia sem chamar as fontes", async () => {
  const livros = provedorFalso("livro", "ol", { obras: [obraLivro] });
  const base = await montar({ provedores: [livros], cache: criarCacheNulo() });
  const r = await fetch(`${base}/obras?q=d`);
  assert.deepEqual(await r.json(), []);
  assert.equal(livros.chamadas, 0);
});

test("agrega as fontes e filtra por categoria", async () => {
  const livros = provedorFalso("livro", "ol", { obras: [obraLivro] });
  const series = provedorFalso("serie", "tv", { obras: [obraSerie] });
  const base = await montar({ provedores: [livros, series], cache: criarCacheNulo() });

  const todas = await (await fetch(`${base}/obras?q=dune`)).json();
  assert.equal(todas.length, 2);

  const so = await (await fetch(`${base}/obras?q=dune&categoria=serie`)).json();
  assert.deepEqual(so.map((o) => o.id), ["tvmaze:1"]);
  assert.equal(livros.chamadas, 1);
});

test("segunda busca igual vem do cache (X-Cache MISS depois HIT)", async () => {
  const livros = provedorFalso("livro", "ol", { obras: [obraLivro] });
  const base = await montar({ provedores: [livros], cache: criarCacheMemoria() });

  const a = await fetch(`${base}/obras?q=Duna`);
  assert.equal(a.headers.get("x-cache"), "MISS");
  const b = await fetch(`${base}/obras?q=duna`);
  assert.equal(b.headers.get("x-cache"), "HIT");
  assert.deepEqual(await b.json(), [obraLivro]);
  assert.equal(livros.chamadas, 1);
});

test("falha parcial devolve o que deu certo e não é guardada em cache", async () => {
  const livros = provedorFalso("livro", "ol", { obras: [obraLivro] });
  const series = provedorFalso("serie", "tv", { falha: true });
  const base = await montar({ provedores: [livros, series], cache: criarCacheMemoria() });

  const a = await fetch(`${base}/obras?q=dune`);
  assert.equal(a.status, 200);
  assert.deepEqual(await a.json(), [obraLivro]);
  const b = await fetch(`${base}/obras?q=dune`);
  assert.equal(b.headers.get("x-cache"), "MISS");
});

test("todas as fontes fora do ar resulta em 502", async () => {
  const base = await montar({
    provedores: [provedorFalso("livro", "ol", { falha: true }), provedorFalso("serie", "tv", { falha: true })],
    cache: criarCacheNulo(),
  });
  const r = await fetch(`${base}/obras?q=dune`);
  assert.equal(r.status, 502);
});

test("/health informa as fontes e o estado do cache", async () => {
  const base = await montar({
    provedores: [provedorFalso("livro", "openlibrary"), provedorFalso("livro", "jikan")],
    cache: criarCacheNulo(),
  });
  const h = await (await fetch(`${base}/health`)).json();
  assert.equal(h.status, "ok");
  assert.equal(h.cache, "desligado");
  assert.deepEqual(Object.keys(h.fontes), ["openlibrary", "jikan"]);
});

test("provider Jikan normaliza mangás e descarta conteúdo adulto", async () => {
  const original = globalThis.fetch;
  let urlChamada = "";
  globalThis.fetch = async (url) => {
    urlChamada = String(url);
    return new Response(
      JSON.stringify({
        data: [
          {
            mal_id: 13, title: "One Piece", title_english: null,
            published: { prop: { from: { year: 1997 } } },
            images: { jpg: { image_url: "http://img/op.jpg" } },
            authors: [{ name: "Oda, Eiichiro" }],
            genres: [{ name: "Action" }, { name: "Adventure" }],
            synopsis: "Piratas.",
          },
          { mal_id: 99, title: "Proibido", genres: [{ name: "Hentai" }] },
        ],
      }),
      { status: 200 }
    );
  };
  try {
    const obras = await jikan.buscar("one piece");
    assert.match(urlChamada, /api\.jikan\.moe\/v4\/manga\?.*sfw=true/);
    assert.equal(obras.length, 1);
    assert.deepEqual(obras[0], {
      id: "jikan:13", titulo: "One Piece", ano: 1997, categoria: "livro",
      imagem: "http://img/op.jpg", autor: "Oda, Eiichiro",
      generos: ["Mangá", "Action", "Adventure"], sinopse: "Piratas.",
    });
  } finally {
    globalThis.fetch = original;
  }
});
