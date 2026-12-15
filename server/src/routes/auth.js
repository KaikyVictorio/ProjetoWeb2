import { Router } from "express";
import { db } from "../db.js";
import { conferirSenha, exigirLogin, gerarHash, gerarToken } from "../auth.js";
import { usuarioCompleto } from "../serializers.js";
import { ErroHttp, texto } from "../util.js";

const router = Router();

const PADRAO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PADRAO_USUARIO = /^[a-z0-9._]{3,30}$/;

// POST /api/auth/cadastro  { nome_usuario, email, senha }
router.post("/cadastro", async (req, res) => {
  const nomeUsuario = texto(req.body.nome_usuario, 30).toLowerCase();
  const email = texto(req.body.email, 120).toLowerCase();
  const senha = typeof req.body.senha === "string" ? req.body.senha : "";

  if (!PADRAO_USUARIO.test(nomeUsuario)) {
    throw new ErroHttp(400, "Nome de usuário inválido: use 3 a 30 letras minúsculas, números, ponto ou underline.");
  }
  if (!PADRAO_EMAIL.test(email)) throw new ErroHttp(400, "E-mail inválido.");
  if (senha.length < 6) throw new ErroHttp(400, "A senha precisa ter pelo menos 6 caracteres.");

  if (await db.um("SELECT 1 FROM usuarios WHERE LOWER(usuario) = LOWER($1)", [nomeUsuario])) {
    throw new ErroHttp(409, "Esse nome de usuário já está em uso.");
  }
  if (await db.um("SELECT 1 FROM usuarios WHERE LOWER(email) = LOWER($1)", [email])) {
    throw new ErroHttp(409, "Já existe uma conta com esse e-mail.");
  }

  const usuario = await db.um(
    "INSERT INTO usuarios (nome, usuario, email, senha_hash) VALUES ($1, $2, $3, $4) RETURNING *",
    [nomeUsuario, nomeUsuario, email, gerarHash(senha)]
  );
  res.status(201).json({ usuario: usuarioCompleto(usuario), token: gerarToken(usuario.id) });
});

// POST /api/auth/login  { email, senha }
router.post("/login", async (req, res) => {
  const email = texto(req.body.email, 120).toLowerCase();
  const senha = typeof req.body.senha === "string" ? req.body.senha : "";

  const usuario = await db.um("SELECT * FROM usuarios WHERE LOWER(email) = LOWER($1)", [email]);
  if (!usuario || !conferirSenha(senha, usuario.senha_hash)) {
    throw new ErroHttp(401, "E-mail ou senha incorretos.");
  }
  res.json({ usuario: usuarioCompleto(usuario), token: gerarToken(usuario.id) });
});

// GET /api/auth/me
router.get("/me", exigirLogin, async (req, res) => {
  const usuario = await db.um("SELECT * FROM usuarios WHERE id = $1", [req.usuario.id]);
  res.json({ usuario: usuarioCompleto(usuario) });
});

export default router;
