import { Router } from "express";
import { db } from "../db.js";
import { exigirLogin, loginOpcional } from "../auth.js";
import { favoritos, wishlist } from "../colecoes.js";
import { logJson, obraJson, SELECT_LOG } from "../serializers.js";
import { ErroHttp, idParam, like, nota, paginacao, texto } from "../util.js";

const router = Router();
const CATEGORIAS = ["livro", "serie", "jogo"];

function dadosDaObra(body) {
  const titulo = texto(body.titulo, 150);
  if (!titulo) throw new ErroHttp(400, "Informe o título da obra.");

  const categoria = texto(body.categoria, 10);
  if (!CATEGORIAS.includes(categoria)) throw new ErroHttp(400, "Categoria inválida (livro, serie ou jogo).");

  let ano = null;
  if (body.ano !== undefined && body.ano !== null && body.ano !== "") {
    ano = Number(body.ano);
    if (!Number.isInteger(ano) || ano < 1000 || ano > new Date().getFullYear() + 5) {
      throw new ErroHttp(400, "Ano inválido.");
    }
  }

  const generos = Array.isArray(body.generos)
    ? body.generos.map((g) => texto(g, 40)).filter(Boolean).slice(0, 10)
    : [];

  return {
    titulo,
    categoria,
    ano,
    imagem: texto(body.imagem, 500) || null,
    autor: texto(body.autor, 120),
    generos: JSON.stringify(generos),
    sinopse: texto(body.sinopse, 3000),
  };
}

async function obraOuErro(id) {
  const obra = await db.um("SELECT * FROM obras WHERE id = $1", [id]);
  if (!obra) throw new ErroHttp(404, "Obra não encontrada.");
  return obra;
}

function exigirDono(obra, usuario) {
  if (obra.criado_por !== usuario.id) {
    throw new ErroHttp(403, "Só quem cadastrou a obra pode alterá-la.");
  }
}

// GET /api/obras?q=&categoria=&limite=&offset=   |   GET /api/obras?ids=1,2,3  (usado pelos serviços de favoritos e wishlist)
router.get("/", async (req, res) => {
  if (typeof req.query.ids === "string") {
    const ids = [...new Set(req.query.ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
    if (ids.length === 0) return res.json([]);
    const linhas = await db.todos("SELECT * FROM obras WHERE id = ANY($1::int[])", [ids]);
    return res.json(linhas.map(obraJson));
  }

  const { limite, offset } = paginacao(req.query);
  const condicoes = [];
  const params = [];
  if (req.query.origem === "externa") {
    condicoes.push("fonte IS NOT NULL AND id_externo IS NOT NULL");
  }

  const q = texto(req.query.q, 100);
  if (q) {
    params.push(like(q));
    condicoes.push(`titulo ILIKE $${params.length} ESCAPE '\\'`);
  }
  if (CATEGORIAS.includes(req.query.categoria)) {
    params.push(req.query.categoria);
    condicoes.push(`categoria = $${params.length}`);
  }

  const where = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";
  const linhas = await db.todos(
    `SELECT * FROM obras ${where} ORDER BY LOWER(titulo) LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, offset]
  );
  res.json(linhas.map(obraJson));
});


// POST /api/obras/importar
router.post("/importar", exigirLogin, async (req, res) => {
  const idExterno = texto(req.body.id, 100);

  if (!idExterno || !idExterno.includes(":")) {
    throw new ErroHttp(400, "ID externo invalido.");
  }

  const [prefixo, ...partes] = idExterno.split(":");
  const idOriginal = partes.join(":");

  const fontes = {
    tvmaze: "serie",
    ol: "livro",
    ftg: "jogo",
  };

  const fonte = prefixo;
  const categoriaEsperada = fontes[fonte];

  if (!categoriaEsperada) {
    throw new ErroHttp(400, "Fonte externa nao suportada.");
  }

  const d = dadosDaObra(req.body);

  if (d.categoria !== categoriaEsperada) {
    throw new ErroHttp(400, "Categoria nao corresponde a fonte externa.");
  }

  const existente = await db.um(
    "SELECT * FROM obras WHERE fonte = $1 AND id_externo = $2",
    [fonte, idOriginal]
  );

  if (existente) {
    return res.json(obraJson(existente));
  }

  await db.query(
    `INSERT INTO obras
      (titulo, ano, categoria, imagem, autor, generos, sinopse, criado_por, fonte, id_externo)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, NULL, $8, $9)
     ON CONFLICT (fonte, id_externo) WHERE fonte IS NOT NULL AND id_externo IS NOT NULL DO NOTHING`,
    [
      d.titulo,
      d.ano,
      d.categoria,
      d.imagem,
      d.autor,
      d.generos,
      d.sinopse,
      fonte,
      idOriginal,
    ]
  );

  const obra = await db.um(
    "SELECT * FROM obras WHERE fonte = $1 AND id_externo = $2",
    [fonte, idOriginal]
  );

  if (!obra) {
    throw new ErroHttp(500, "Nao foi possivel importar a obra.");
  }

  res.status(201).json(obraJson(obra));
});


// POST /api/obras
router.post("/", exigirLogin, async (req, res) => {
  const d = dadosDaObra(req.body);
  const obra = await db.um(
    `INSERT INTO obras (titulo, ano, categoria, imagem, autor, generos, sinopse, criado_por)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8) RETURNING *`,
    [d.titulo, d.ano, d.categoria, d.imagem, d.autor, d.generos, d.sinopse, req.usuario.id]
  );
  res.status(201).json(obraJson(obra));
});

// GET /api/obras/:id  (com média e, se logado, o que o usuário já fez com ela)
router.get("/:id", loginOpcional, async (req, res) => {
  const obra = await obraOuErro(idParam(req.params.id));
  const { media, total } = await db.um(
    "SELECT AVG(nota)::float8 AS media, COUNT(*)::int AS total FROM notas WHERE obra_id = $1 AND nota > 0",
    [obra.id]
  );

  const resposta = { ...obraJson(obra), media: media ?? null, totalNotas: total };

  if (req.usuario) {
    const uid = req.usuario.id;
    // favorito e wishlist vêm dos microsserviços; se algum estiver fora do ar, vem false
    const [favorito, naWishlist, notaLinha] = await Promise.all([
      favoritos.tem(uid, obra.id),
      wishlist.tem(uid, obra.id),
      db.um("SELECT nota FROM notas WHERE usuario_id = $1 AND obra_id = $2", [uid, obra.id]),
    ]);
    resposta.minha = {
      nota: notaLinha?.nota ?? 0,
      favorito,
      wishlist: naWishlist,
    };
  }
  res.json(resposta);
});

// PUT /api/obras/:id
router.put("/:id", exigirLogin, async (req, res) => {
  const obra = await obraOuErro(idParam(req.params.id));
  exigirDono(obra, req.usuario);
  const d = dadosDaObra(req.body);
  const atualizada = await db.um(
    `UPDATE obras SET titulo = $1, ano = $2, categoria = $3, imagem = $4, autor = $5, generos = $6::jsonb, sinopse = $7
     WHERE id = $8 RETURNING *`,
    [d.titulo, d.ano, d.categoria, d.imagem, d.autor, d.generos, d.sinopse, obra.id]
  );
  res.json(obraJson(atualizada));
});

// DELETE /api/obras/:id
router.delete("/:id", exigirLogin, async (req, res) => {
  const obra = await obraOuErro(idParam(req.params.id));
  exigirDono(obra, req.usuario);
  await db.query("DELETE FROM obras WHERE id = $1", [obra.id]);
  favoritos.removerObra(obra.id);
  wishlist.removerObra(obra.id);
  res.status(204).end();
});

// GET /api/obras/:id/reviews?limite=&offset=
router.get("/:id/reviews", async (req, res) => {
  const obra = await obraOuErro(idParam(req.params.id));
  const { limite, offset } = paginacao(req.query, 10, 50);
  const [{ n: total }, linhas] = await Promise.all([
    db.um("SELECT COUNT(*)::int AS n FROM logs WHERE obra_id = $1 AND texto <> ''", [obra.id]),
    db.todos(
      `${SELECT_LOG} WHERE l.obra_id = $1 AND l.texto <> '' ORDER BY l.data DESC, l.id DESC LIMIT $2 OFFSET $3`,
      [obra.id, limite, offset]
    ),
  ]);
  res.json({ total, itens: linhas.map(logJson) });
});

// PUT /api/obras/:id/nota  { nota }  (0 remove a nota)
router.put("/:id/nota", exigirLogin, async (req, res) => {
  const obra = await obraOuErro(idParam(req.params.id));
  const valor = nota(req.body.nota);
  if (valor === 0) {
    await db.query("DELETE FROM notas WHERE usuario_id = $1 AND obra_id = $2", [req.usuario.id, obra.id]);
  } else {
    await db.query(
      `INSERT INTO notas (usuario_id, obra_id, nota) VALUES ($1, $2, $3)
       ON CONFLICT (usuario_id, obra_id) DO UPDATE SET nota = EXCLUDED.nota`,
      [req.usuario.id, obra.id, valor]
    );
  }
  const { media, total } = await db.um(
    "SELECT AVG(nota)::float8 AS media, COUNT(*)::int AS total FROM notas WHERE obra_id = $1 AND nota > 0",
    [obra.id]
  );
  res.json({ nota: valor, media: media ?? null, totalNotas: total });
});

export default router;
