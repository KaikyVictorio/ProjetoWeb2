import { createClient } from "redis";

// Cache opcional em Redis. Sem REDIS_URL, ou com o Redis fora do ar, o catálogo
// continua funcionando: toda busca vira MISS e vai direto às fontes externas.
export function criarCacheRedis(url = process.env.REDIS_URL, { ttlSegundos = 600 } = {}) {
  if (!url) return criarCacheNulo();

  const cliente = createClient({
    url,
    socket: { connectTimeout: 1500, reconnectStrategy: (n) => Math.min(n * 200, 5000) },
  });
  cliente.on("error", (e) => console.error(`[catalogo] redis: ${e.message}`));
  cliente.connect().catch(() => {});

  const pronto = () => cliente.isReady;

  return {
    async get(chave) {
      if (!pronto()) return null;
      try {
        const bruto = await cliente.get(chave);
        return bruto ? JSON.parse(bruto) : null;
      } catch {
        return null;
      }
    },
    async set(chave, valor) {
      if (!pronto()) return;
      try {
        await cliente.set(chave, JSON.stringify(valor), { EX: ttlSegundos });
      } catch {
        /* cache é opcional */
      }
    },
    disponivel: pronto,
    async fechar() {
      if (cliente.isOpen) await cliente.quit().catch(() => {});
    },
  };
}

export function criarCacheNulo() {
  return { get: async () => null, set: async () => {}, disponivel: () => false, fechar: async () => {} };
}

// Cache em memória (testes e uso local)
export function criarCacheMemoria() {
  const mapa = new Map();
  return {
    get: async (k) => mapa.get(k) ?? null,
    set: async (k, v) => void mapa.set(k, v),
    disponivel: () => true,
    fechar: async () => {},
  };
}
