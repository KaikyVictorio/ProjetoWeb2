import { Router } from "express";
import { db } from "../db.js";
import { exigirLogin } from "../auth.js";
import { buscarNotaRotacao } from "../serializers.js";
import { ErroHttp, idParam } from "../util.js";

const router = Router();
router.use(exigirLogin);

const MAX_NOTAS_POR_CATEGORIA = 4;
const MAX_TEXTO = 200;
const NOMES = { livro: "livro", serie: "série", jogo: "jogo" };

function textoNota(valor) {
  if (typeof valor !== "string") {
    throw new ErroHttp(400, "Escreva um comentário.");
  }
  const limpo = valor.trim();
  if (!limpo) {
    throw new ErroHttp(400, "Escreva um comentário.");
  }
  if (limpo.length > MAX_TEXTO) {
    throw new ErroHttp(400, `O comentário deve ter no máximo ${MAX_TEXTO} caracteres.`);
  }
  return limpo;
}

async function notaDoUsuario(id, usuarioId) {
  const nota = await db.um("SELECT * FROM notas_rotacao WHERE id = $1", [id]);
  if (!nota) throw new ErroHttp(404, "Nota não encontrada.");
  if (nota.usuario_id !== usuarioId) throw new ErroHttp(403, "Essa nota não é sua.");
  return nota;
}

router.post("/", async (req, res) => {
  const obraId = idParam(req.body.obraId, "Obra");
  const texto = textoNota(req.body.texto);

  const obra = await db.um("SELECT id, categoria FROM obras WHERE id = $1", [obraId]);
  if (!obra) throw new ErroHttp(404, "Obra não encontrada.");

  const naRotacao = await db.um(
    "SELECT 1 FROM rotacao WHERE usuario_id = $1 AND obra_id = $2",
    [req.usuario.id, obra.id]
  );
  if (!naRotacao) {
    throw new ErroHttp(400, "Esta obra não está na sua rotação atual.");
  }

  const jaTem = await db.um(
    "SELECT 1 FROM notas_rotacao WHERE usuario_id = $1 AND obra_id = $2",
    [req.usuario.id, obra.id]
  );
  if (jaTem) {
    throw new ErroHttp(400, "Você já escreveu uma nota para esta obra.");
  }

  const { n } = await db.um(
    `SELECT COUNT(*)::int AS n FROM notas_rotacao nr JOIN obras o ON o.id = nr.obra_id
     WHERE nr.usuario_id = $1 AND o.categoria = $2`,
    [req.usuario.id, obra.categoria]
  );
  if (n >= MAX_NOTAS_POR_CATEGORIA) {
    throw new ErroHttp(400, `Limite de ${MAX_NOTAS_POR_CATEGORIA} notas na categoria ${NOMES[obra.categoria]} atingido.`);
  }

  let id;
  try {
    ({ id } = await db.um(
      `INSERT INTO notas_rotacao (usuario_id, obra_id, texto)
       VALUES ($1, $2, $3) RETURNING id`,
      [req.usuario.id, obra.id, texto]
    ));
  } catch (erro) {
    if (erro?.code === "23505") {
      throw new ErroHttp(400, "Você já escreveu uma nota para esta obra.");
    }
    throw erro;
  }

  res.status(201).json(await buscarNotaRotacao(id));
});

router.put("/:id", async (req, res) => {
  const nota = await notaDoUsuario(idParam(req.params.id), req.usuario.id);
  const texto = textoNota(req.body.texto);

  await db.query(
    "UPDATE notas_rotacao SET texto = $1, atualizado_em = NOW() WHERE id = $2",
    [texto, nota.id]
  );
  res.json(await buscarNotaRotacao(nota.id));
});

router.delete("/:id", async (req, res) => {
  const nota = await notaDoUsuario(idParam(req.params.id), req.usuario.id);
  await db.query("DELETE FROM notas_rotacao WHERE id = $1", [nota.id]);
  res.status(204).end();
});

export default router;
