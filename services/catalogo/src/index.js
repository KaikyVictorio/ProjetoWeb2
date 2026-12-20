
import express from "express";

import openlibrary from "./providers/openlibrary.js";
import freetogame from "./providers/freetogame.js";
import tvmaze from "./providers/tvmaze.js";

const app = express();

const PORT = process.env.PORT || 4001;

const provedores = [openlibrary, tvmaze, freetogame];

app.get("/health", (_req, res) => {
  res.json({
    servico: "catalogo",
    status: "ok",
    fontes: Object.fromEntries(
      provedores.map((p) => [p.categoria, p.disponivel()])
    ),
  });
});

// GET /obras?q=&categoria=
app.get("/obras", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const categoria = req.query.categoria;

  if (q.length < 2) {
    return res.json([]);
  }

  const alvo = provedores.filter(
    (p) => p.disponivel() && (!categoria || p.categoria === categoria)
  );

  const resultados = await Promise.allSettled(
    alvo.map((p) => p.buscar(q))
  );

  const obras = [];
  let falhas = 0;

  resultados.forEach((r, i) => {
    if (r.status === "fulfilled") {
      obras.push(...r.value);
    } else {
      falhas++;

      console.error(
        `[catalogo] falha em ${alvo[i].categoria}: ${r.reason.message}`
      );
    }
  });

  if (alvo.length > 0 && falhas === alvo.length) {
    return res.status(502).json({
      erro: "fontes externas indisponíveis",
    });
  }

  res.json(obras);
});

// GET /destaques?tipo=livro|serie|jogo&limite=N
app.get("/destaques", async (req, res) => {
  const tipo = String(req.query.tipo ?? "").trim().toLowerCase();
  const limiteBruto = Number(req.query.limite);
  const limite =
    Number.isInteger(limiteBruto) && limiteBruto > 0
      ? Math.min(limiteBruto, 30)
      : 12;

  if (tipo) {
    const provedor = provedores.find((p) => p.categoria === tipo);
    if (!provedor) {
      return res.status(400).json({ mensagem: "Tipo inválido (livro, serie ou jogo)." });
    }
    if (!provedor.disponivel()) {
      return res.json([]);
    }
    try {
      const itens = await provedor.destaques(limite);
      return res.json(itens);
    } catch (erro) {
      console.error(`[catalogo] falha em destaques/${tipo}: ${erro.message}`);
      return res.status(502).json({ mensagem: "Fonte externa indisponível." });
    }
  }

  const alvo = provedores.filter((p) => p.disponivel());
  const resultados = await Promise.allSettled(alvo.map((p) => p.destaques(limite)));

  const resposta = { livros: [], series: [], jogos: [] };
  const chavePorCategoria = { livro: "livros", serie: "series", jogo: "jogos" };
  let falhas = 0;

  resultados.forEach((r, i) => {
    const cat = alvo[i].categoria;
    if (r.status === "fulfilled") {
      resposta[chavePorCategoria[cat]] = r.value;
    } else {
      falhas++;
      console.error(`[catalogo] falha em destaques/${cat}: ${r.reason.message}`);
    }
  });

  if (alvo.length > 0 && falhas === alvo.length) {
    return res.status(502).json({ mensagem: "Fontes externas indisponíveis." });
  }

  res.json(resposta);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[catalogo] rodando na porta ${PORT}`);
});
