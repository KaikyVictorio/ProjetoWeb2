// Modo reserva SEM Docker: sobe client + gateway + server + catálogo + social + favoritos + wishlist.
// Uso:  PG_URL_BASE=postgres://estante:estante@localhost:5432 node scripts/dev-local.mjs
// Opcional: ADMIN_EMAILS=ana@email.com  (promove essa conta a admin ao subir o server)
// Precisa de um Postgres e de `npm install` já feito em client, server, gateway e services/*.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const { Client } = createRequire(import.meta.url)("../server/node_modules/pg");
const BASE = process.env.PG_URL_BASE || "postgres://estante:estante@localhost:5432";
const comum = { ...process.env, JWT_SECRET: "dev-local-jwt-secret", INTERNAL_TOKEN: "dev-local-token-interno" };
const filhos = [];

async function garantirBanco(nome) {
  const c = new Client({ connectionString: `${BASE}/postgres` });
  await c.connect();
  const { rowCount } = await c.query("SELECT 1 FROM pg_database WHERE datname = $1", [nome]);
  if (!rowCount) await c.query(`CREATE DATABASE ${nome}`);
  await c.end();
}

function subir(nome, dir, comando, env) {
  const p = spawn(comando[0], comando.slice(1), { cwd: dir, env: { ...comum, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  const prefixo = (d) => String(d).split("\n").filter(Boolean).forEach((l) => console.log(`[${nome}] ${l}`));
  p.stdout.on("data", prefixo);
  p.stderr.on("data", prefixo);
  p.on("exit", (c) => c && console.log(`[${nome}] terminou com código ${c}`));
  filhos.push(p);
}

for (const b of ["estante", "social", "favoritos", "wishlist"]) await garantirBanco(b);

const local = (p) => `http://localhost:${p}`;
const node = ["node", "src/index.js"];
subir("server", "server", node, { PORT: 3001, DATABASE_URL: `${BASE}/estante`, SOCIAL_URL: local(4002), FAVORITOS_URL: local(4003), WISHLIST_URL: local(4004) });
subir("social", "services/social", node, { PORT: 4002, DATABASE_URL: `${BASE}/social`, LEGADO_URL: local(3001) });
subir("favoritos", "services/favoritos", node, { PORT: 4003, DATABASE_URL: `${BASE}/favoritos`, LEGADO_URL: local(3001) });
subir("wishlist", "services/wishlist", node, { PORT: 4004, DATABASE_URL: `${BASE}/wishlist`, LEGADO_URL: local(3001) });
subir("catalogo", "services/catalogo", node, { PORT: 4001 });
subir("gateway", "gateway", node, { PORT: 3000, CATALOGO_URL: local(4001), SOCIAL_URL: local(4002), FAVORITOS_URL: local(4003), WISHLIST_URL: local(4004), LEGADO_URL: local(3001) });
subir("client", "client", ["npx", "vite"], { VITE_PROXY_TARGET: local(3000) });

console.log("\nAplicação em http://localhost:5173  (Ctrl+C encerra tudo)\n");
const encerrar = () => { filhos.forEach((p) => p.kill()); process.exit(0); };
process.on("SIGINT", encerrar);
process.on("SIGTERM", encerrar);
