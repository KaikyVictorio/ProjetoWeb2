import pg from "pg";
import { garantirBanco } from "./garantirBanco.js";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL não definida.");
}

await garantirBanco(process.env.DATABASE_URL);

// Banco PRÓPRIO do serviço: nenhum outro serviço lê ou escreve aqui.
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function criarExecutor(alvo) {
  return {
    query: (sql, params = []) => alvo.query(sql, params),
    async um(sql, params = []) {
      const { rows } = await alvo.query(sql, params);
      return rows[0] ?? null;
    },
    async todos(sql, params = []) {
      const { rows } = await alvo.query(sql, params);
      return rows;
    },
  };
}

export const db = criarExecutor(pool);

export async function transacao(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const resultado = await fn(criarExecutor(client));
    await client.query("COMMIT");
    return resultado;
  } catch (erro) {
    await client.query("ROLLBACK");
    throw erro;
  } finally {
    client.release();
  }
}

// Sem FOREIGN KEY de propósito: os dados de referência moram em outro serviço.
await pool.query(`
  CREATE TABLE IF NOT EXISTS seguidores (
    seguidor_id INTEGER NOT NULL,
    seguido_id  INTEGER NOT NULL,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    ordem       BIGSERIAL,
    PRIMARY KEY (seguidor_id, seguido_id),
    CHECK (seguidor_id <> seguido_id)
  );
  CREATE INDEX IF NOT EXISTS idx_seguidores_seguido ON seguidores(seguido_id);

  -- Guarda marcadores, ex.: se os dados antigos já foram importados do monólito
  CREATE TABLE IF NOT EXISTS meta (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  );
`);
