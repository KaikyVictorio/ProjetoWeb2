import { Router } from "express";
import { db } from "../db.js";
import { ErroHttp } from "../util.js";
import { INTERNAL_TOKEN } from "../config.js";

// Rotas só para outros serviços. O gateway bloqueia /api/interno e aqui exigimos o token.
const router = Router();

router.use((req, _res, next) => {
  if (req.headers["x-token-interno"] !== INTERNAL_TOKEN()) {
    throw new ErroHttp(401, "Acesso interno negado.");
  }
  next();
});

// GET /api/interno/seguidores  (usado uma vez pelo serviço social para importar os dados antigos)
router.get("/seguidores", async (_req, res) => {
  res.json(await db.todos("SELECT seguidor_id, seguido_id FROM seguidores"));
});

// GET /api/interno/favoritos  (usado uma vez pelo serviço de favoritos para importar os dados antigos)
router.get("/favoritos", async (_req, res) => {
  res.json(await db.todos("SELECT usuario_id, obra_id, criado_em FROM favoritos"));
});

// GET /api/interno/wishlist  (usado uma vez pelo serviço de wishlist para importar os dados antigos)
router.get("/wishlist", async (_req, res) => {
  res.json(await db.todos("SELECT usuario_id, obra_id, criado_em FROM wishlist"));
});

export default router;
