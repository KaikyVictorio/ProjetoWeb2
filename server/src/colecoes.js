// Acesso direto às tabelas favoritos e wishlist no PostgreSQL enquanto os microsserviços estiverem desativados.
import { db } from "./db.js";

function colecaoLocal(tabela) {
  return {
    nome: tabela,
    async tem(usuarioId, obraId) {
      const linha = await db.um(
        `SELECT 1 FROM ${tabela} WHERE usuario_id = $1 AND obra_id = $2`,
        [usuarioId, obraId]
      );
      return Boolean(linha);
    },
    // ON DELETE CASCADE no PostgreSQL já remove os registros.
    removerUsuario: () => Promise.resolve(),
    removerObra: () => Promise.resolve(),
  };
}

export const favoritos = colecaoLocal("favoritos");
export const wishlist = colecaoLocal("wishlist");

export async function wishlistRecentes(usuarioId, limite = 3) {
  const linhas = await db.todos(
    "SELECT obra_id FROM wishlist WHERE usuario_id = $1 ORDER BY criado_em DESC, obra_id LIMIT $2",
    [usuarioId, limite]
  );
  return linhas.map((l) => l.obra_id);
}
