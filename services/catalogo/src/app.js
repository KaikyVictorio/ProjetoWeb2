import express from "express";

// Monta o app com dependências injetáveis (facilita testar sem rede e sem Redis).
export function criarApp({ provedores, cache }) {
  const app = express();

  app.get("/health", (_req, res) => {
    res.json({
      servico: "catalogo",
      status: "ok",
      cache: cache.disponivel() ? "redis" : "desligado",
      fontes: Object.fromEntries(provedores.map((p) => [p.nome ?? p.categoria, p.disponivel()])),
    });
  });

  // GET /obras?q=&categoria=
  app.get("/obras", async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    const categoria = req.query.categoria ? String(req.query.categoria) : "";

    if (q.length < 2) return res.json([]);

    const chave = `catalogo:obras:${categoria || "todas"}:${q.toLowerCase()}`;
    const guardado = await cache.get(chave);
    if (guardado) {
      res.set("X-Cache", "HIT");
      return res.json(guardado);
    }

    const alvo = provedores.filter((p) => p.disponivel() && (!categoria || p.categoria === categoria));
    const resultados = await Promise.allSettled(alvo.map((p) => p.buscar(q)));

    const obras = [];
    let falhas = 0;

    resultados.forEach((r, i) => {
      if (r.status === "fulfilled") {
        obras.push(...r.value);
      } else {
        falhas++;
        console.error(`[catalogo] falha em ${alvo[i].nome ?? alvo[i].categoria}: ${r.reason.message}`);
      }
    });

    res.set("X-Cache", "MISS");

    if (alvo.length > 0 && falhas === alvo.length) {
      return res.status(502).json({ erro: "fontes externas indisponíveis" });
    }

    // Resposta parcial (alguma fonte caiu) não vai para o cache, para não "congelar" a falha.
    if (falhas === 0) await cache.set(chave, obras);

    res.json(obras);
  });

  return app;
}
