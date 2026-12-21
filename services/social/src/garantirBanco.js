import pg from "pg";

// Garante que o banco do serviço existe. Se o volume do Postgres é antigo (criado antes dos
// bancos social/favoritos/wishlist existirem), o script de db/init NÃO roda de novo; sem isto o
// serviço cairia na subida e o gateway devolveria 503. Também espera o Postgres aceitar conexões.
export async function garantirBanco(url, { tentativas = 30, esperaMs = 1000 } = {}) {
  const alvo = new URL(url);
  const nome = decodeURIComponent(alvo.pathname.slice(1));
  if (!/^[A-Za-z0-9_]+$/.test(nome)) throw new Error(`Nome de banco inválido na DATABASE_URL: ${nome}`);

  for (let tentativa = 1; ; tentativa++) {
    try {
      const c = new pg.Client({ connectionString: url });
      await c.connect();
      await c.end();
      return;
    } catch (erro) {
      if (erro.code === "3D000") {
        // o banco não existe: cria pelo banco de manutenção "postgres"
        const admin = new URL(url);
        admin.pathname = "/postgres";
        const c = new pg.Client({ connectionString: admin.toString() });
        await c.connect();
        try {
          await c.query(`CREATE DATABASE ${nome}`);
          console.log(`[db] banco "${nome}" criado.`);
        } catch (e) {
          if (e.code !== "42P04") throw e; // 42P04 = já existe (outro serviço criou ao mesmo tempo)
        } finally {
          await c.end();
        }
        continue;
      }
      if (tentativa >= tentativas) throw erro;
      console.log(`[db] aguardando o Postgres (${tentativa}/${tentativas}): ${erro.code || erro.message}`);
      await new Promise((ok) => setTimeout(ok, esperaMs));
    }
  }
}
