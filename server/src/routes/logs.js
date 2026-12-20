import { Router } from "express";
import { db } from "../db.js";
import { exigirLogin } from "../auth.js";
import { buscarLog, logHomeJson, logJson, SELECT_LOG, SELECT_LOG_HOME } from "../serializers.js";
import { seguindoIds } from "../social.js";
import { dataValida, ErroHttp, idParam, nota, paginacao, texto } from "../util.js";

const router = Router();

function dadosDoLog(body) {
  return {
    nota: nota(body.nota),
    texto: texto(body.texto, 5000),
    spoiler: Boolean(body.spoiler),
    jaFeito: Boolean(body.jaFeito),
    data: dataValida(body.data),
  };
}

// Mantém a "nota atual" da obra em sincronia com o último log que tem nota
async function sincronizarNota(usuarioId, obraId, valor) {
  if (valor > 0) {
    await db.query(
      `INSERT INTO notas (usuario_id, obra_id, nota) VALUES ($1, $2, $3)
       ON CONFLICT (usuario_id, obra_id) DO UPDATE SET nota = EXCLUDED.nota`,
      [usuarioId, obraId, valor]
    );
  }
}

async function logDoUsuario(id, usuarioId) {
  const log = await db.um("SELECT * FROM logs WHERE id = $1", [id]);
  if (!log) throw new ErroHttp(404, "Log não encontrado.");
  if (log.usuario_id !== usuarioId) throw new ErroHttp(403, "Esse log não é seu.");
  return log;
}

// GET /api/logs/feed?limite=   (atividade de toda a comunidade)
router.get("/feed", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 20, 50);
  const linhas = await db.todos(
    `${SELECT_LOG} ORDER BY l.data DESC, l.id DESC LIMIT $1 OFFSET $2`,
    [limite, offset]
  );
  res.json(linhas.map(logJson));
});

// GET /api/logs/reviews-recentes?limite=3   (reviews mais recentes de qualquer usuário)
router.get("/reviews-recentes", async (req, res) => {
  const { limite } = paginacao(req.query, 3, 20);
  const linhas = await db.todos(
    `${SELECT_LOG_HOME} WHERE l.texto <> '' ORDER BY l.data DESC, l.id DESC LIMIT $1`,
    [limite]
  );
  res.json(linhas.map(logHomeJson));
});

// GET /api/logs/amigos?limite=10   (atividade dos usuários que o logado segue)
router.get("/amigos", exigirLogin, async (req, res) => {
  const { limite } = paginacao(req.query, 10, 50);
  const ids = await seguindoIds(req.usuario.id);

  // Usa os IDs ao vivo do serviço social; se ele estiver fora do ar, faz JOIN na tabela local
  let linhas;
  if (ids !== null) {
    if (ids.length === 0) return res.json([]);
    linhas = await db.todos(
      `${SELECT_LOG_HOME} WHERE l.usuario_id = ANY($1::int[]) ORDER BY l.data DESC, l.id DESC LIMIT $2`,
      [ids, limite]
    );
  } else {
    linhas = await db.todos(
      `${SELECT_LOG_HOME}
       JOIN seguidores s ON s.seguido_id = l.usuario_id AND s.seguidor_id = $1
       ORDER BY l.data DESC, l.id DESC LIMIT $2`,
      [req.usuario.id, limite]
    );
  }

  res.json(linhas.map(logHomeJson));
});

// POST /api/logs  { obraId, nota, texto, spoiler, jaFeito, data }
router.post("/", exigirLogin, async (req, res) => {
  const obraId = idParam(req.body.obraId, "Obra");
  if (!(await db.um("SELECT 1 FROM obras WHERE id = $1", [obraId]))) {
    throw new ErroHttp(404, "Obra não encontrada.");
  }
  const d = dadosDoLog(req.body);

  const { id } = await db.um(
    `INSERT INTO logs (usuario_id, obra_id, nota, texto, spoiler, ja_feito, data)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [req.usuario.id, obraId, d.nota, d.texto, d.spoiler, d.jaFeito, d.data]
  );

  await sincronizarNota(req.usuario.id, obraId, d.nota);
  res.status(201).json(await buscarLog(id));
});

// PUT /api/logs/:id  { nota, texto, spoiler, jaFeito, data }
router.put("/:id", exigirLogin, async (req, res) => {
  const log = await logDoUsuario(idParam(req.params.id), req.usuario.id);
  const d = dadosDoLog({ data: log.data, ...req.body });

  await db.query(
    "UPDATE logs SET nota = $1, texto = $2, spoiler = $3, ja_feito = $4, data = $5 WHERE id = $6",
    [d.nota, d.texto, d.spoiler, d.jaFeito, d.data, log.id]
  );

  await sincronizarNota(req.usuario.id, log.obra_id, d.nota);
  res.json(await buscarLog(log.id));
});

// DELETE /api/logs/:id
router.delete("/:id", exigirLogin, async (req, res) => {
  const log = await logDoUsuario(idParam(req.params.id), req.usuario.id);
  await db.query("DELETE FROM logs WHERE id = $1", [log.id]);
  res.status(204).end();
});

export default router;
