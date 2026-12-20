import { Router } from "express";
import { db, transacao } from "../db.js";
import { exigirLogin } from "../auth.js";
import { obraResumo, usuarioBasico } from "../serializers.js";
import { ErroHttp, idParam, paginacao, texto } from "../util.js";

const router = Router();

async function obrasDaLista(listaId, executor = db) {
  const linhas = await executor.todos(
    `SELECT o.* FROM lista_obras lo JOIN obras o ON o.id = lo.obra_id
     WHERE lo.lista_id = $1 ORDER BY lo.posicao`,
    [listaId]
  );
  return linhas.map(obraResumo);
}

async function listaJson(l, { completa = false, executor = db } = {}) {
  const [autor, obras] = await Promise.all([
    executor.um("SELECT * FROM usuarios WHERE id = $1", [l.usuario_id]),
    obrasDaLista(l.id, executor),
  ]);
  const previa = completa
    ? obras
    : [...obras.filter((o) => Boolean(o.imagem)), ...obras.filter((o) => !o.imagem)].slice(0, 5);

    const tipos = new Set(obras.map((o) => o.categoria).filter(Boolean));
  const tipo = tipos.size === 0 ? null : tipos.size > 1 ? "mista" : [...tipos][0];

  return {
    id: l.id,
    titulo: l.titulo,
    descricao: l.descricao,
    criadoEm: l.criado_em,
    autor: usuarioBasico(autor),
    total: obras.length,
    tipo,
    obras: previa,
    obraIds: obras.map((o) => o.id),
  };
}

async function dadosDaLista(body) {
  const titulo = texto(body.titulo, 80);
  if (!titulo) throw new ErroHttp(400, "Informe o nome da lista.");

  const brutos = Array.isArray(body.obraIds) ? body.obraIds : [];
  if (brutos.some((id) => typeof id === "string" && id.includes(":"))) {
    throw new ErroHttp(400, "Importe as obras externas antes de salvar a lista.");
  }

  const ids = brutos.map(Number);
  const unicos = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  const existentes = unicos.length
    ? new Set(
        (await db.todos("SELECT id FROM obras WHERE id = ANY($1::int[])", [unicos])).map((o) => o.id)
      )
    : new Set();

  const obraIds = unicos.filter((id) => existentes.has(id));
  if (obraIds.length === 0) throw new ErroHttp(400, "Adicione pelo menos 1 obra à lista.");

  return {
    titulo,
    descricao: texto(body.descricao, 1000),
    obraIds,
  };
}

async function gravarObras(listaId, obraIds, executor = db) {
  await executor.query("DELETE FROM lista_obras WHERE lista_id = $1", [listaId]);
  for (const [i, obraId] of obraIds.entries()) {
    await executor.query(
      "INSERT INTO lista_obras (lista_id, obra_id, posicao) VALUES ($1, $2, $3)",
      [listaId, obraId, i]
    );
  }
}

async function listaOuErro(id, executor = db) {
  const lista = await executor.um("SELECT * FROM listas WHERE id = $1", [id]);
  if (!lista) throw new ErroHttp(404, "Lista não encontrada.");
  return lista;
}

function exigirDona(lista, usuario) {
  if (lista.usuario_id !== usuario.id) throw new ErroHttp(403, "Essa lista não é sua.");
}

// GET /api/listas?usuario=&q=&limite=&offset=
router.get("/", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 12, 100);
  const params = [];
  const condicoes = [];

  if (req.query.usuario) {
    params.push(idParam(req.query.usuario, "Usuário"));
    condicoes.push(`usuario_id = $${params.length}`);
  }

  const busca = String(req.query.q ?? "").trim().slice(0, 80);
  if (busca) {
    params.push(`%${busca.replace(/[\\%_]/g, "\\$&")}%`);
    condicoes.push(`titulo ILIKE $${params.length}`);
  }

  const where = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";
  const linhas = await db.todos(
    `SELECT * FROM listas ${where} ORDER BY criado_em DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, offset]
  );
  res.json(await Promise.all(linhas.map((l) => listaJson(l))));
});

// GET /api/listas/:id
router.get("/:id", async (req, res) => {
  const lista = await listaOuErro(idParam(req.params.id));
  res.json(await listaJson(lista, { completa: true }));
});

// POST /api/listas  { titulo, descricao, obraIds }
router.post("/", exigirLogin, async (req, res) => {
  const d = await dadosDaLista(req.body);
  const id = await transacao(async (tx) => {
    const { id: novaId } = await tx.um(
      "INSERT INTO listas (usuario_id, titulo, descricao) VALUES ($1, $2, $3) RETURNING id",
      [req.usuario.id, d.titulo, d.descricao]
    );
    await gravarObras(novaId, d.obraIds, tx);
    return novaId;
  });
  res.status(201).json(await listaJson(await listaOuErro(id), { completa: true }));
});

// PUT /api/listas/:id
router.put("/:id", exigirLogin, async (req, res) => {
  const lista = await listaOuErro(idParam(req.params.id));
  exigirDona(lista, req.usuario);
  const d = await dadosDaLista(req.body);
  await transacao(async (tx) => {
    await tx.query("UPDATE listas SET titulo = $1, descricao = $2 WHERE id = $3", [
      d.titulo,
      d.descricao,
      lista.id,
    ]);
    await gravarObras(lista.id, d.obraIds, tx);
  });
  res.json(await listaJson(await listaOuErro(lista.id), { completa: true }));
});

// DELETE /api/listas/:id
router.delete("/:id", exigirLogin, async (req, res) => {
  const lista = await listaOuErro(idParam(req.params.id));
  exigirDona(lista, req.usuario);
  await db.query("DELETE FROM listas WHERE id = $1", [lista.id]);
  res.status(204).end();
});

export default router;