import { Router } from "express";
import { db } from "../db.js";
import { exigirLogin, loginOpcional } from "../auth.js";
import { logJson, notaRotacaoJson, obraResumo, SELECT_LOG, SELECT_NOTA_ROTACAO, usuarioBasico, usuarioCompleto } from "../serializers.js";
import { favoritos, wishlist, wishlistRecentes } from "../colecoes.js";
import { contagens, removerUsuario, seguindoIds } from "../social.js";
import { ErroHttp, idParam, like, paginacao, texto } from "../util.js";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

const router = Router();

const ACAO_POR_CATEGORIA = { livro: "lendo", jogo: "jogando", serie: "assistindo" };

async function usuarioOuErro(id) {
  const usuario = await db.um("SELECT * FROM usuarios WHERE id = $1", [id]);
  if (!usuario) throw new ErroHttp(404, "Usuário não encontrado.");
  return usuario;
}

// GET /api/usuarios?q=&limite=   |   GET /api/usuarios?ids=1,2,3  (usado pelo serviço social)
router.get("/", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 50, 200);
  const q = texto(req.query.q, 60);

  if (typeof req.query.ids === "string") {
    const ids = [...new Set(req.query.ids.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);
    if (ids.length === 0) return res.json([]);
    const linhas = await db.todos("SELECT * FROM usuarios WHERE id = ANY($1::int[])", [ids]);
    return res.json(linhas.map(usuarioBasico));
  }

  const linhas = q
    ? await db.todos(
        `SELECT * FROM usuarios WHERE nome ILIKE $1 ESCAPE '\\' OR usuario ILIKE $1 ESCAPE '\\'
         ORDER BY LOWER(nome) LIMIT $2 OFFSET $3`,
        [like(q), limite, offset]
      )
    : await db.todos("SELECT * FROM usuarios ORDER BY LOWER(nome) LIMIT $1 OFFSET $2", [limite, offset]);
  res.json(linhas.map(usuarioBasico));
});

// PUT /api/usuarios/me  { nome, bio, foto, capa, infos:[{rotulo,valor}] }
router.put("/me", exigirLogin, async (req, res) => {
  const nome = texto(req.body.nome, 60);
  if (!nome) throw new ErroHttp(400, "Informe seu nome.");

  const foto = req.body.foto === undefined ? null : texto(req.body.foto, 500);
  const capa = req.body.capa === undefined ? null : texto(req.body.capa, 500);

  const infos = Array.isArray(req.body.infos)
    ? req.body.infos
        .map((i) => ({ rotulo: texto(i?.rotulo, 30), valor: texto(i?.valor, 60) }))
        .filter((i) => i.rotulo && i.valor)
        .slice(0, 8)
    : [];

  const usuario = await db.um(
    `UPDATE usuarios
     SET nome = $1,
         bio = $2,
         foto = COALESCE($3, foto),
         capa = COALESCE($4, capa),
         infos = $5::jsonb
     WHERE id = $6
     RETURNING *`,
    [nome, texto(req.body.bio, 300), foto, capa, JSON.stringify(infos), req.usuario.id]
  );
  res.json({ usuario: usuarioCompleto(usuario) });
});

// DELETE /api/usuarios/me  (apaga a conta e tudo que é dela)
router.delete("/me", exigirLogin, async (req, res) => {
  await db.query("DELETE FROM usuarios WHERE id = $1", [req.usuario.id]);
  removerUsuario(req.usuario.id);
  favoritos.removerUsuario(req.usuario.id);
  wishlist.removerUsuario(req.usuario.id);
  res.status(204).end();
});

// GET /api/usuarios/me/atividade-amigos?limite=7  (últimas atividades em até 2 meses de quem eu sigo)
router.get("/me/atividade-amigos", exigirLogin, async (req, res) => {
  const { limite } = paginacao(req.query, 7, 50);
  const ids = await seguindoIds(req.usuario.id);

  // Usa os IDs ao vivo do serviço social; se ele estiver fora do ar, consulta a tabela local
  let filtroUsuarios;
  let params;
  if (ids !== null) {
    if (ids.length === 0) return res.json([]);
    filtroUsuarios = "usuario_id = ANY($1::int[])";
    params = [ids, limite];
  } else {
    filtroUsuarios = "usuario_id IN (SELECT seguido_id FROM seguidores WHERE seguidor_id = $1)";
    params = [req.usuario.id, limite];
  }

  // Para logs antigos (ex.: seed), usa l.data; para logs de hoje, preserva o horário exato de l.criado_em
  const dataLog = `
    CASE
      WHEN l.data = l.criado_em::date
        OR l.data = (l.criado_em AT TIME ZONE 'America/Sao_Paulo')::date
      THEN l.criado_em
      ELSE (l.data + TIME '12:00') AT TIME ZONE 'UTC'
    END
  `;

  const linhas = await db.todos(
    `WITH eventos AS (
       SELECT
         'finalizou-' || l.id AS id,
         'finalizou' AS tipo,
         ${dataLog} AS em,
         NULL::double precision AS nota,
         l.usuario_id,
         l.obra_id,
         NULL::int AS lista_id,
         NULL::text AS lista_titulo
       FROM logs l
       WHERE l.${filtroUsuarios}

       UNION ALL

       SELECT
         'avaliacao-' || l.id AS id,
         'avaliacao' AS tipo,
         ${dataLog} AS em,
         l.nota AS nota,
         l.usuario_id,
         l.obra_id,
         NULL::int AS lista_id,
         NULL::text AS lista_titulo
       FROM logs l
       WHERE l.nota > 0 AND l.${filtroUsuarios}

       UNION ALL

       SELECT
         'lista-' || li.id AS id,
         'lista' AS tipo,
         li.criado_em AS em,
         NULL::double precision AS nota,
         li.usuario_id,
         NULL::int AS obra_id,
         li.id AS lista_id,
         li.titulo AS lista_titulo
       FROM listas li
       WHERE li.${filtroUsuarios}

       UNION ALL

       SELECT
         'rotacao-' || r.usuario_id || '-' || r.obra_id AS id,
         'rotacao' AS tipo,
         r.criado_em AS em,
         NULL::double precision AS nota,
         r.usuario_id,
         r.obra_id,
         NULL::int AS lista_id,
         NULL::text AS lista_titulo
       FROM rotacao r
       WHERE r.${filtroUsuarios}
     )
     SELECT e.id, e.tipo, e.em, e.nota, e.lista_id, e.lista_titulo,
            u.id AS u_id, u.nome AS u_nome, u.usuario AS u_usuario, u.foto AS u_foto,
            o.id AS o_id, o.titulo AS o_titulo, o.categoria AS o_tipo, o.imagem AS o_capa
     FROM eventos e
     JOIN usuarios u ON u.id = e.usuario_id
     LEFT JOIN obras o ON o.id = e.obra_id
     WHERE e.em >= NOW() - INTERVAL '2 months'
     ORDER BY e.em DESC, e.tipo ASC, e.id DESC
     LIMIT $2`,
    params
  );

  const resposta = linhas.map((r) => {
    const item = {
      id: r.id,
      tipo: r.tipo,
      em: r.em instanceof Date ? r.em.toISOString() : r.em,
      usuario: {
        id: r.u_id,
        nome: r.u_nome,
        usuario: r.u_usuario,
        foto: r.u_foto || "",
      },
    };
    if (r.tipo === "avaliacao") item.nota = r.nota;
    if (r.o_id !== null) {
      item.obra = {
        id: r.o_id,
        titulo: r.o_titulo,
        tipo: r.o_tipo,
        capa: r.o_capa || null,
      };
    }
    if (r.lista_id !== null) {
      item.lista = {
        id: r.lista_id,
        titulo: r.lista_titulo,
      };
    }
    return item;
  });

  res.json(resposta);
});

// GET /api/usuarios/:id  (perfil público; seguidores/seguindo/euSigo vêm do serviço social)
router.get("/:id", loginOpcional, async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const { seguidores, seguindo, euSigo } = await contagens(usuario.id, req.usuario?.id);

  const { email, ...publico } = usuarioCompleto(usuario);
  res.json({ ...publico, seguidores, seguindo, euSigo });
});

// POST/DELETE /api/usuarios/:id/seguir e GET /api/usuarios/:id/{seguidores,seguindo}
// (atendidos diretamente no PostgreSQL enquanto services/social estiver desativado)
router.post("/:id/seguir", exigirLogin, async (req, res) => {
  const alvo = await usuarioOuErro(idParam(req.params.id));
  if (alvo.id === req.usuario.id) throw new ErroHttp(400, "Você não pode seguir a si mesmo.");
  await db.query(
    "INSERT INTO seguidores (seguidor_id, seguido_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [req.usuario.id, alvo.id]
  );
  res.status(204).end();
});

router.delete("/:id/seguir", exigirLogin, async (req, res) => {
  await db.query(
    "DELETE FROM seguidores WHERE seguidor_id = $1 AND seguido_id = $2",
    [req.usuario.id, idParam(req.params.id)]
  );
  res.status(204).end();
});

async function listarConexoes(req, res, { filtro, outro }) {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const { limite, offset } = paginacao(req.query, 100, 100);

  const linhas = await db.todos(
    `SELECT u.* FROM seguidores s
     JOIN usuarios u ON u.id = s.${outro}
     WHERE s.${filtro} = $1
     ORDER BY LOWER(u.nome), u.id
     LIMIT $2 OFFSET $3`,
    [usuario.id, limite, offset]
  );

  let euSigo = new Set();
  if (req.usuario && linhas.length) {
    const ids = linhas.map((u) => u.id);
    const meus = await db.todos(
      "SELECT seguido_id FROM seguidores WHERE seguidor_id = $1 AND seguido_id = ANY($2::int[])",
      [req.usuario.id, ids]
    );
    euSigo = new Set(meus.map((l) => l.seguido_id));
  }

  res.json(linhas.map((u) => ({ ...usuarioBasico(u), euSigo: euSigo.has(u.id) })));
}

router.get("/:id/seguidores", loginOpcional, (req, res) =>
  listarConexoes(req, res, { filtro: "seguido_id", outro: "seguidor_id" })
);

router.get("/:id/seguindo", loginOpcional, (req, res) =>
  listarConexoes(req, res, { filtro: "seguidor_id", outro: "seguido_id" })
);

// GET /api/usuarios/:id/resumo  (início do perfil: rotação, atividade, estatísticas, fila)
router.get("/:id/resumo", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));

  const [rotacaoLinhas, idsFila, atividadeLinhas] = await Promise.all([
    db.todos(
      `SELECT o.* FROM rotacao r JOIN obras o ON o.id = r.obra_id
       WHERE r.usuario_id = $1 ORDER BY r.criado_em, o.id`,
      [usuario.id]
    ),
    wishlistRecentes(usuario.id, 3),
    db.todos(
      `${SELECT_LOG} WHERE l.usuario_id = $1 ORDER BY l.data DESC, l.id DESC LIMIT 3`,
      [usuario.id]
    ),
  ]);

  const rotacao = { lendo: [], jogando: [], assistindo: [] };
  for (const o of rotacaoLinhas) {
    rotacao[ACAO_POR_CATEGORIA[o.categoria]].push({ ...obraResumo(o), tipo: o.categoria });
  }

  // fila = 3 últimas da wishlist (que é do serviço services/wishlist; fora do ar = fila vazia)
  const idsValidos = idsFila.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const obrasFila = idsValidos.length
    ? new Map(
        (await db.todos("SELECT * FROM obras WHERE id = ANY($1::int[])", [idsValidos])).map((o) => [o.id, o])
      )
    : new Map();
  const fila = idsValidos.map((id) => obrasFila.get(id)).filter(Boolean).map(obraResumo);

  const atividade = atividadeLinhas.map(logJson);

  const anoAtual = new Date().getFullYear();
  const estatisticas = await Promise.all(
    [
      { categoria: "livro", nome: "livros", cor: "#7A81E1" },
      { categoria: "serie", nome: "séries", cor: "#f1d37f" },
      { categoria: "jogo", nome: "jogos", cor: "#75D9E6" },
    ].map(async ({ categoria, nome, cor }) => {
      const [totalLinha, anoLinha] = await Promise.all([
        db.um(
          `SELECT COUNT(DISTINCT l.obra_id)::int AS n FROM logs l JOIN obras o ON o.id = l.obra_id
           WHERE l.usuario_id = $1 AND o.categoria = $2`,
          [usuario.id, categoria]
        ),
        db.um(
          `SELECT COUNT(*)::int AS n FROM logs l JOIN obras o ON o.id = l.obra_id
           WHERE l.usuario_id = $1 AND o.categoria = $2 AND EXTRACT(YEAR FROM l.data)::int = $3`,
          [usuario.id, categoria, anoAtual]
        ),
      ]);
      return { nome, cor, total: totalLinha.n, ano: anoLinha.n };
    })
  );

  res.json({ rotacao, fila, atividade, estatisticas });
});

router.get("/:id/notas-rotacao", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const linhas = await db.todos(
    `${SELECT_NOTA_ROTACAO} WHERE nr.usuario_id = $1 ORDER BY nr.criado_em, nr.id`,
    [usuario.id]
  );
  res.json(linhas.map(notaRotacaoJson));
});

// GET /api/usuarios/:id/logs?apenasReviews=1
router.get("/:id/logs", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const filtro = req.query.apenasReviews === "1" ? "AND l.texto <> ''" : "";
  const linhas = await db.todos(
    `${SELECT_LOG} WHERE l.usuario_id = $1 ${filtro} ORDER BY l.data DESC, l.id DESC`,
    [usuario.id]
  );
  res.json(linhas.map(logJson));
});

// GET /api/usuarios/:id/acervo  (obras que a pessoa já registrou)
router.get("/:id/acervo", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const linhas = await db.todos(
    `SELECT o.*, MAX(l.data) AS ultimo FROM logs l JOIN obras o ON o.id = l.obra_id
     WHERE l.usuario_id = $1 GROUP BY o.id ORDER BY ultimo DESC, o.id DESC`,
    [usuario.id]
  );
  res.json(linhas.map(obraResumo));
});

function agruparObras(linhas) {
  const grupos = { livro: [], serie: [], jogo: [] };
  for (const o of linhas) grupos[o.categoria]?.push(obraResumo(o));
  return grupos;
}

// GET /api/usuarios/:id/favoritos  -> { livro: [], serie: [], jogo: [] }
router.get("/:id/favoritos", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const linhas = await db.todos(
    `SELECT o.* FROM favoritos f JOIN obras o ON o.id = f.obra_id
     WHERE f.usuario_id = $1 ORDER BY f.criado_em, o.id`,
    [usuario.id]
  );
  res.json(agruparObras(linhas));
});

// GET /api/usuarios/:id/wishlist  -> { livro: [], serie: [], jogo: [] }
router.get("/:id/wishlist", async (req, res) => {
  const usuario = await usuarioOuErro(idParam(req.params.id));
  const linhas = await db.todos(
    `SELECT o.* FROM wishlist w JOIN obras o ON o.id = w.obra_id
     WHERE w.usuario_id = $1 ORDER BY w.criado_em DESC, o.id DESC`,
    [usuario.id]
  );
  res.json(agruparObras(linhas));
});

export const DIR_UPLOADS = path.resolve("uploads");
fs.mkdirSync(DIR_UPLOADS, { recursive: true });

const EXTENSOES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

function criarRecebedor(campo, maxMB) {
  const upload = multer({
    storage: multer.diskStorage({
      destination: DIR_UPLOADS,
      filename: (_req, file, cb) => cb(null, crypto.randomUUID() + EXTENSOES[file.mimetype]),
    }),
    limits: { fileSize: maxMB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(null, Boolean(EXTENSOES[file.mimetype])),
  });

  return (req, res, next) => {
    upload.single(campo)(req, res, (err) => {
      if (!err) return next();
      const grande = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE";
      next(new ErroHttp(400, grande ? `A imagem deve ter no máximo ${maxMB} MB.` : "Falha ao enviar a imagem."));
    });
  };
}

const receberFoto = criarRecebedor("foto", 2);
const receberCapa = criarRecebedor("capa", 5);

function apagarArquivo(url) {
  if (!url?.startsWith("/api/uploads/")) return;
  fs.unlink(path.join(DIR_UPLOADS, path.basename(url)), () => {});
}

// POST /api/usuarios/me/foto
router.post("/me/foto", exigirLogin, receberFoto, async (req, res) => {
  if (!req.file) throw new ErroHttp(400, "Envie uma imagem JPG, PNG ou WebP de até 2 MB.");

  const atual = await db.um("SELECT foto FROM usuarios WHERE id = $1", [req.usuario.id]);
  const url = `/api/uploads/${req.file.filename}`;

  await db.query("UPDATE usuarios SET foto = $1 WHERE id = $2", [url, req.usuario.id]);
  apagarArquivo(atual?.foto);
  res.json({ foto: url });
});

// DELETE /api/usuarios/me/foto
router.delete("/me/foto", exigirLogin, async (req, res) => {
  const atual = await db.um("SELECT foto FROM usuarios WHERE id = $1", [req.usuario.id]);
  await db.query("UPDATE usuarios SET foto = '' WHERE id = $1", [req.usuario.id]);
  apagarArquivo(atual?.foto);
  res.status(204).end();
});

// POST /api/usuarios/me/capa
router.post("/me/capa", exigirLogin, receberCapa, async (req, res) => {
  if (!req.file) throw new ErroHttp(400, "Envie uma imagem JPG, PNG ou WebP de até 5 MB.");

  const atual = await db.um("SELECT capa FROM usuarios WHERE id = $1", [req.usuario.id]);
  const url = `/api/uploads/${req.file.filename}`;

  await db.query("UPDATE usuarios SET capa = $1 WHERE id = $2", [url, req.usuario.id]);
  apagarArquivo(atual?.capa);
  res.json({ capa: url });
});

// DELETE /api/usuarios/me/capa
router.delete("/me/capa", exigirLogin, async (req, res) => {
  const atual = await db.um("SELECT capa FROM usuarios WHERE id = $1", [req.usuario.id]);
  await db.query("UPDATE usuarios SET capa = '' WHERE id = $1", [req.usuario.id]);
  apagarArquivo(atual?.capa);
  res.status(204).end();
});

export default router;
