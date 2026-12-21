import fs from "node:fs";
import pg from "pg";

const { Pool, types } = pg;

types.setTypeParser(1082, (valor) => valor);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL não definida.");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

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

export async function inicializarBanco() {
  const sql = fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
  await pool.query(sql);
  await promoverAdmins();
}

// ADMIN_EMAILS (lista separada por vírgula) promove contas JÁ EXISTENTES a admin ao subir o server.
// Não vale no cadastro de propósito: o e-mail não é verificado, então quem cadastrasse
// primeiro um e-mail "de admin" ganharia o painel.
export async function promoverAdmins() {
  const emails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (emails.length === 0) return;
  const { rowCount } = await pool.query(
    "UPDATE usuarios SET papel = 'admin' WHERE LOWER(email) = ANY($1) AND papel <> 'admin'",
    [emails]
  );
  if (rowCount > 0) console.log(`[server] ${rowCount} conta(s) promovida(s) a admin via ADMIN_EMAILS.`);
}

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
