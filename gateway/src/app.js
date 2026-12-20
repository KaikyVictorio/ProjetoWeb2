import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";

// Monta o gateway com as URLs dos serviços injetáveis (os testes usam servidores falsos).
export function criarGateway({ CATALOGO_URL, SOCIAL_URL, FAVORITOS_URL, WISHLIST_URL, LEGADO_URL }) {
  const app = express();

  // Não usar express.json() aqui.

  // Serviço fora do ar: devolve { mensagem } como o resto da API (o front mostra esse texto)
  const aoFalhar = {
    error(erro, _req, res) {
      console.error(`[gateway] falha ao falar com um serviço: ${erro.message}`);
      if (typeof res.writeHead !== "function" || res.headersSent) return;
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ mensagem: "Serviço temporariamente indisponível. Tente de novo em instantes." }));
    },
  };

  app.get("/health", (_req, res) => {
    res.json({ servico: "gateway", status: "ok" });
  });

  // Rotas internas (entre serviços) nunca saem pelo gateway
  app.use("/api/interno", (_req, res) => {
    res.status(404).json({ mensagem: "Rota não encontrada." });
  });

  // /api/catalogo/* -> serviço de catálogo
  app.use(
    createProxyMiddleware({
      target: CATALOGO_URL,
      changeOrigin: true,
      on: aoFalhar,
      pathFilter: "/api/catalogo",
      pathRewrite: { "^/api/catalogo": "" },
    })
  );

  // Enquanto os microsserviços social, favoritos e wishlist estiverem desativados,
  // /api/usuarios/:id/{seguir,seguidores,seguindo}, /api/me/{favoritos,wishlist}
  // e /api/usuarios/:id/{favoritos,wishlist} caem no proxy de /api -> LEGADO_URL (server).
  // (Os blocos abaixo foram preservados comentados para reativação futura.)
  /*
  // /api/usuarios/:id/{seguir,seguidores,seguindo} -> serviço social (sem o prefixo /api)
  const ROTAS_SOCIAL = /^\/api\/usuarios\/[^/]+\/(seguir|seguidores|seguindo)\/?$/;
  app.use(
    createProxyMiddleware({
      target: SOCIAL_URL,
      changeOrigin: true,
      on: aoFalhar,
      pathFilter: (pathname) => ROTAS_SOCIAL.test(pathname),
      pathRewrite: { "^/api": "" },
    })
  );

  // /api/me/favoritos[/:obraId] e /api/usuarios/:id/favoritos -> serviço de favoritos (sem o prefixo /api)
  const ROTAS_FAVORITOS = /^\/api\/(me\/favoritos(\/[^/]+)?|usuarios\/[^/]+\/favoritos)\/?$/;
  app.use(
    createProxyMiddleware({
      target: FAVORITOS_URL,
      changeOrigin: true,
      on: aoFalhar,
      pathFilter: (pathname) => ROTAS_FAVORITOS.test(pathname),
      pathRewrite: { "^/api": "" },
    })
  );

  // /api/me/wishlist[/:obraId] e /api/usuarios/:id/wishlist -> serviço de wishlist (sem o prefixo /api)
  const ROTAS_WISHLIST = /^\/api\/(me\/wishlist(\/[^/]+)?|usuarios\/[^/]+\/wishlist)\/?$/;
  app.use(
    createProxyMiddleware({
      target: WISHLIST_URL,
      changeOrigin: true,
      on: aoFalhar,
      pathFilter: (pathname) => ROTAS_WISHLIST.test(pathname),
      pathRewrite: { "^/api": "" },
    })
  );
  */

  // o resto de /api/* -> server legado
  app.use(
    createProxyMiddleware({
      target: LEGADO_URL,
      changeOrigin: true,
      on: aoFalhar,
      pathFilter: "/api",
    })
  );

  return app;
}
