import { db, transacao } from "./db.js";
import { exportarWishlist } from "./legado.js";

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

const jaImportou = async () =>
  Boolean(await db.um("SELECT 1 FROM meta WHERE chave = 'importado_do_legado'"));

// Copia UMA vez a wishlist que estava no banco do monólito.
// O marcador em `meta` evita ressuscitar dados antigos se a pessoa esvaziar a wishlist depois.
export async function importarDoLegado({ tentativas = 30, esperaMs = 2000 } = {}) {
  if (await jaImportou()) return { importados: 0, jaFeito: true };

  for (let i = 1; i <= tentativas; i++) {
    try {
      const linhas = await exportarWishlist();
      let importados = 0;
      await transacao(async (tx) => {
        for (const l of linhas) {
          const usuario = Number(l.usuario_id);
          const obra = Number(l.obra_id);
          if (!Number.isInteger(usuario) || usuario <= 0 || !Number.isInteger(obra) || obra <= 0) continue;
          const criadoEm = typeof l.criado_em === "string" ? l.criado_em : null; // mantém a ordem original
          const r = await tx.query(
            "INSERT INTO wishlist (usuario_id, obra_id, criado_em) VALUES ($1, $2, COALESCE($3::timestamptz, clock_timestamp())) ON CONFLICT DO NOTHING",
            [usuario, obra, criadoEm]
          );
          importados += r.rowCount;
        }
        await tx.query(
          `INSERT INTO meta (chave, valor) VALUES ('importado_do_legado', now()::text)
           ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`
        );
      });
      console.log(`[wishlist] ${importados} itens importados do monólito.`);
      return { importados, jaFeito: false };
    } catch (erro) {
      console.warn(`[wishlist] importação adiada (${i}/${tentativas}): ${erro.message}`);
      await espera(esperaMs);
    }
  }
  console.error("[wishlist] não consegui importar do monólito; tento de novo na próxima inicialização.");
  return { importados: 0, jaFeito: false, falhou: true };
}
