import { criarGateway } from "./app.js";

const PORT = process.env.PORT || 3000;

const app = criarGateway({
  CATALOGO_URL: process.env.CATALOGO_URL || "http://localhost:4001",
  SOCIAL_URL: process.env.SOCIAL_URL || "http://localhost:4002",
  FAVORITOS_URL: process.env.FAVORITOS_URL || "http://localhost:4003",
  WISHLIST_URL: process.env.WISHLIST_URL || "http://localhost:4004",
  LEGADO_URL: process.env.LEGADO_URL || "http://localhost:3001",
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[gateway] rodando na porta ${PORT}`);
});
