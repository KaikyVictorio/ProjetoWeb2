import { Router } from "express";
import { db } from "../db.js";
import { exigirAdmin } from "../auth.js";
import { favoritos, wishlist } from "../colecoes.js";
import { removerUsuario } from "../social.js";
import { estadoDaFila, reenviarEsgotadas } from "../limpeza.js";
import { ErroHttp, idParam, like, paginacao, texto } from "../util.js";

// Painel administrativo. Tudo aqui exige papel "admin" e fica registrado em auditoria_admin.
// Apagar usuário/obra segue a mesma limpeza das rotas normais: apaga no monólito e avisa
// social, favoritos e wishlist (DELETE /interno/...) para removerem os dados órfãos.
const router = Router();
router.use(exigirAdmin);

const PAPEIS = ["usuario", "admin"];
const CATEGORIAS = ["livro", "serie", "jogo"];

async function auditar(admin, acao, alvoTipo, alvoId, detalhe = "") {
  await db.query(
    "INSERT INTO auditoria_admin (admin_id, admin_nome, acao, alvo_tipo, alvo_id, detalhe) VALUES ($1, $2, $3, $4, $5, $6)",
    [admin.id, admin.usuario, acao, alvoTipo, alvoId, detalhe]
  );
}

// GET /api/admin/resumo
router.get("/resumo", async (_req, res) => {
  const r = await db.um(`
    SELECT (SELECT COUNT(*) FROM usuarios)::int AS usuarios,
           (SELECT COUNT(*) FROM usuarios WHERE papel = 'admin')::int AS admins,
           (SELECT COUNT(*) FROM obras)::int AS obras,
           (SELECT COUNT(*) FROM logs)::int AS logs,
           (SELECT COUNT(*) FROM listas)::int AS listas`);
  res.json({ ...r, limpezas: await estadoDaFila() });
});

// POST /api/admin/limpezas/reenviar  (dá mais tentativas às limpezas que esgotaram)
router.post("/limpezas/reenviar", async (req, res) => {
  const r = await reenviarEsgotadas();
  if (r.reiniciadas > 0) await auditar(req.usuario, "reenviar", "limpeza", 0, `${r.reiniciadas} aviso(s) reiniciado(s)`);
  res.json({ ...r, limpezas: await estadoDaFila() });
});

// GET /api/admin/usuarios?q=&limite=&offset=
router.get("/usuarios", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 20, 100);
  const q = texto(req.query.q, 60);
  const filtro = q ? "WHERE u.usuario ILIKE $1 OR u.email ILIKE $1 OR u.nome ILIKE $1" : "";
  const params = q ? [like(q)] : [];

  const [{ n: total }, itens] = await Promise.all([
    db.um(`SELECT COUNT(*)::int AS n FROM usuarios u ${filtro}`, params),
    db.todos(
      `SELECT u.id, u.nome, u.usuario, u.email, u.papel, u.criado_em,
              (SELECT COUNT(*)::int FROM logs l WHERE l.usuario_id = u.id) AS logs
       FROM usuarios u ${filtro}
       ORDER BY u.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limite, offset]
    ),
  ]);
  res.json({ total, itens });
});

async function usuarioAlvo(id) {
  const u = await db.um("SELECT id, usuario, email, papel FROM usuarios WHERE id = $1", [id]);
  if (!u) throw new ErroHttp(404, "Usuário não encontrado.");
  return u;
}

// PATCH /api/admin/usuarios/:id/papel  { papel: "admin" | "usuario" }
router.patch("/usuarios/:id/papel", async (req, res) => {
  const alvo = await usuarioAlvo(idParam(req.params.id, "Usuário"));
  const papel = texto(req.body?.papel, 20);
  if (!PAPEIS.includes(papel)) throw new ErroHttp(400, "Papel inválido: use 'usuario' ou 'admin'.");
  if (alvo.id === req.usuario.id) throw new ErroHttp(400, "Você não pode alterar o seu próprio papel.");
  if (alvo.papel === papel) return res.json({ id: alvo.id, papel });

  await db.query("UPDATE usuarios SET papel = $1 WHERE id = $2", [papel, alvo.id]);
  await auditar(req.usuario, papel === "admin" ? "promover" : "rebaixar", "usuario", alvo.id, alvo.usuario);
  res.json({ id: alvo.id, papel });
});

// DELETE /api/admin/usuarios/:id
router.delete("/usuarios/:id", async (req, res) => {
  const alvo = await usuarioAlvo(idParam(req.params.id, "Usuário"));
  if (alvo.id === req.usuario.id) {
    throw new ErroHttp(400, "Para apagar a sua própria conta use o seu perfil.");
  }
  if (alvo.papel === "admin") throw new ErroHttp(403, "Rebaixe o administrador antes de apagar a conta.");

  await db.query("DELETE FROM usuarios WHERE id = $1", [alvo.id]);
  removerUsuario(alvo.id);
  favoritos.removerUsuario(alvo.id);
  wishlist.removerUsuario(alvo.id);
  await auditar(req.usuario, "apagar", "usuario", alvo.id, `${alvo.usuario} <${alvo.email}>`);
  res.status(204).end();
});

// GET /api/admin/obras?q=&categoria=&limite=&offset=
router.get("/obras", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 20, 100);
  const q = texto(req.query.q, 60);
  const categoria = texto(req.query.categoria, 10);
  if (categoria && !CATEGORIAS.includes(categoria)) throw new ErroHttp(400, "Categoria inválida.");

  const condicoes = [];
  const params = [];
  if (q) { params.push(like(q)); condicoes.push(`o.titulo ILIKE $${params.length}`); }
  if (categoria) { params.push(categoria); condicoes.push(`o.categoria = $${params.length}`); }
  const filtro = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";

  const [{ n: total }, itens] = await Promise.all([
    db.um(`SELECT COUNT(*)::int AS n FROM obras o ${filtro}`, params),
    db.todos(
      `SELECT o.id, o.titulo, o.ano, o.categoria, o.autor, o.criado_em, u.usuario AS criado_por,
              (SELECT COUNT(*)::int FROM logs l WHERE l.obra_id = o.id) AS logs
       FROM obras o LEFT JOIN usuarios u ON u.id = o.criado_por ${filtro}
       ORDER BY o.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limite, offset]
    ),
  ]);
  res.json({ total, itens });
});

// DELETE /api/admin/obras/:id
router.delete("/obras/:id", async (req, res) => {
  const id = idParam(req.params.id, "Obra");
  const obra = await db.um("SELECT id, titulo, categoria FROM obras WHERE id = $1", [id]);
  if (!obra) throw new ErroHttp(404, "Obra não encontrada.");

  await db.query("DELETE FROM obras WHERE id = $1", [obra.id]);
  favoritos.removerObra(obra.id);
  wishlist.removerObra(obra.id);
  await auditar(req.usuario, "apagar", "obra", obra.id, `${obra.titulo} (${obra.categoria})`);
  res.status(204).end();
});

// GET /api/admin/auditoria?limite=&offset=
router.get("/auditoria", async (req, res) => {
  const { limite, offset } = paginacao(req.query, 20, 100);
  const [{ n: total }, itens] = await Promise.all([
    db.um("SELECT COUNT(*)::int AS n FROM auditoria_admin"),
    db.todos(
      "SELECT id, admin_nome, acao, alvo_tipo, alvo_id, detalhe, criado_em FROM auditoria_admin ORDER BY criado_em DESC, id DESC LIMIT $1 OFFSET $2",
      [limite, offset]
    ),
  ]);
  res.json({ total, itens });
});

export default router;
