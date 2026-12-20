import express from "express";
import { db } from "./db.js";
import { exigirLogin, loginOpcional, somenteInterno } from "./auth.js";
import { buscarUsuarios } from "./legado.js";
import { importarDoLegado } from "./importar.js";
import { ErroHttp, idParam, paginacao } from "./util.js";

export const app = express();
app.use(express.json({ limit: "10kb" }));

app.get("/health", (_req, res) => res.json({ servico: "social", status: "ok" }));

// ---------- Rotas públicas (o gateway repassa /api/usuarios/:id/... para cá) ----------

// POST /usuarios/:id/seguir
app.post("/usuarios/:id/seguir", exigirLogin, async (req, res) => {
  const alvo = idParam(req.params.id, "Usuário");
  if (alvo === req.usuarioId) throw new ErroHttp(400, "Você não pode seguir a si mesmo.");

  // Os usuários moram no monólito: confirma que quem segue e quem é seguido existem
  const achados = new Set((await buscarUsuarios([req.usuarioId, alvo])).map((u) => u.id));
  if (!achados.has(req.usuarioId)) throw new ErroHttp(401, "Faça login para continuar.");
  if (!achados.has(alvo)) throw new ErroHttp(404, "Usuário não encontrado.");

  await db.query(
    "INSERT INTO seguidores (seguidor_id, seguido_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [req.usuarioId, alvo]
  );
  res.status(204).end();
});

// DELETE /usuarios/:id/seguir  (idempotente)
app.delete("/usuarios/:id/seguir", exigirLogin, async (req, res) => {
  await db.query("DELETE FROM seguidores WHERE seguidor_id = $1 AND seguido_id = $2", [
    req.usuarioId,
    idParam(req.params.id, "Usuário"),
  ]);
  res.status(204).end();
});

// Lista quem segue / quem é seguido, já com nome e foto e com "euSigo" para quem está logado
async function listar(req, res, { filtro, outro }) {
  const id = idParam(req.params.id, "Usuário");
  const { limite, offset } = paginacao(req.query, 100, 100);

  const ids = (
    await db.todos(
      `SELECT ${outro} AS id FROM seguidores WHERE ${filtro} = $1
       ORDER BY criado_em DESC, ordem DESC LIMIT $2 OFFSET $3`,
      [id, limite, offset]
    )
  ).map((l) => l.id);

  const porId = new Map((await buscarUsuarios(ids)).map((u) => [u.id, u]));

  let euSigo = new Set();
  if (req.usuarioId && ids.length) {
    const linhas = await db.todos(
      "SELECT seguido_id FROM seguidores WHERE seguidor_id = $1 AND seguido_id = ANY($2::int[])",
      [req.usuarioId, ids]
    );
    euSigo = new Set(linhas.map((l) => l.seguido_id));
  }

  // mantém a ordem (mais recentes primeiro) e descarta contas que já foram apagadas
  res.json(
    ids
      .filter((i) => porId.has(i))
      .map((i) => ({ ...porId.get(i), euSigo: euSigo.has(i) }))
  );
}

// GET /usuarios/:id/seguidores
app.get("/usuarios/:id/seguidores", loginOpcional, (req, res) =>
  listar(req, res, { filtro: "seguido_id", outro: "seguidor_id" })
);

// GET /usuarios/:id/seguindo
app.get("/usuarios/:id/seguindo", loginOpcional, (req, res) =>
  listar(req, res, { filtro: "seguidor_id", outro: "seguido_id" })
);

// ---------- Rotas internas (só outros serviços, com x-token-interno) ----------

// GET /interno/contagem/:id?viewer=  -> usado pelo monólito no perfil público
app.get("/interno/contagem/:id", somenteInterno, async (req, res) => {
  const id = idParam(req.params.id, "Usuário");
  const viewer = Number(req.query.viewer);
  const n = async (sql, ...p) => (await db.um(sql, p)).n;

  res.json({
    seguidores: await n("SELECT COUNT(*)::int AS n FROM seguidores WHERE seguido_id = $1", id),
    seguindo: await n("SELECT COUNT(*)::int AS n FROM seguidores WHERE seguidor_id = $1", id),
    euSigo:
      Number.isInteger(viewer) && viewer > 0
        ? (await n("SELECT COUNT(*)::int AS n FROM seguidores WHERE seguidor_id = $1 AND seguido_id = $2", viewer, id)) > 0
        : false,
  });
});

// GET /interno/seguindo-ids/:id -> IDs seguidos pelo usuário (usado pelo monólito na Home)
app.get("/interno/seguindo-ids/:id", somenteInterno, async (req, res) => {
  const id = idParam(req.params.id, "Usuário");
  const linhas = await db.todos("SELECT seguido_id AS id FROM seguidores WHERE seguidor_id = $1", [id]);
  res.json({ ids: linhas.map((l) => l.id) });
});

// DELETE /interno/usuarios/:id  -> o monólito avisa que a conta foi apagada
app.delete("/interno/usuarios/:id", somenteInterno, async (req, res) => {
  const id = idParam(req.params.id, "Usuário");
  await db.query("DELETE FROM seguidores WHERE seguidor_id = $1 OR seguido_id = $1", [id]);
  res.status(204).end();
});

// ---------- Erros ----------

app.use((_req, res) => res.status(404).json({ mensagem: "Rota não encontrada." }));

app.use((erro, _req, res, _next) => {
  if (erro.type === "entity.parse.failed") return res.status(400).json({ mensagem: "JSON inválido." });
  if (erro.status) return res.status(erro.status).json({ mensagem: erro.message });
  console.error(erro);
  res.status(500).json({ mensagem: "Erro interno do servidor." });
});

if (process.env.NODE_ENV !== "test") {
  const PORT = process.env.PORT || 4002;
  app.listen(PORT, "0.0.0.0", (erro) => {
    if (erro) throw erro; // Express 5 entrega o erro de listen (ex.: porta ocupada) aqui
    console.log(`[social] rodando na porta ${PORT}`);
    importarDoLegado(); // em segundo plano; tenta até o monólito subir
  });
}
