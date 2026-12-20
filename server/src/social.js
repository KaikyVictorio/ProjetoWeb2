// Acesso direto à tabela seguidores no PostgreSQL enquanto services/social estiver desativado.
import { db } from "./db.js";

export async function contagens(usuarioId, visitanteId) {
  const [seg, sgd, eu] = await Promise.all([
    db.um("SELECT COUNT(*)::int AS n FROM seguidores WHERE seguido_id = $1", [usuarioId]),
    db.um("SELECT COUNT(*)::int AS n FROM seguidores WHERE seguidor_id = $1", [usuarioId]),
    visitanteId
      ? db.um("SELECT 1 FROM seguidores WHERE seguidor_id = $1 AND seguido_id = $2", [visitanteId, usuarioId])
      : Promise.resolve(null),
  ]);
  return { seguidores: seg.n, seguindo: sgd.n, euSigo: Boolean(eu) };
}

export async function seguindoIds(usuarioId) {
  const linhas = await db.todos("SELECT seguido_id AS id FROM seguidores WHERE seguidor_id = $1", [usuarioId]);
  return linhas.map((l) => l.id);
}

// ON DELETE CASCADE no PostgreSQL já remove os registros de seguidores.
export function removerUsuario() {
  return Promise.resolve();
}
