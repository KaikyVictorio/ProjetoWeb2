import express from "express";
import cors from "cors";
import { inicializarBanco, promoverAdmins } from "./db.js";
import { popularSeVazio } from "./seed.js";
import authRouter from "./routes/auth.js";
import usuariosRouter from "./routes/usuarios.js";
import obrasRouter from "./routes/obras.js";
import logsRouter from "./routes/logs.js";
import listasRouter from "./routes/listas.js";
import meRouter from "./routes/me.js";
import notasRotacaoRouter from "./routes/notasRotacao.js";
import internoRouter from "./routes/interno.js";
import { DIR_UPLOADS } from "./routes/usuarios.js";
import adminRouter from "./routes/admin.js";
import { iniciarLimpeza } from "./limpeza.js";

export const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRouter);
app.use("/api/usuarios", usuariosRouter);
app.use("/api/obras", obrasRouter);
app.use("/api/logs", logsRouter);
app.use("/api/listas", listasRouter);
app.use("/api/me", meRouter);
app.use("/api/notas-rotacao", notasRotacaoRouter);
app.use("/api/interno", internoRouter);
app.use("/api/admin", adminRouter);

app.use("/api/uploads", express.static(DIR_UPLOADS, { maxAge: "7d" }));

app.use("/api", (_req, res) => res.status(404).json({ mensagem: "Rota não encontrada." }));

// Handler global: todo erro vira { mensagem } (o front mostra esse texto)
app.use((erro, _req, res, _next) => {
  if (erro.type === "entity.parse.failed") return res.status(400).json({ mensagem: "JSON inválido." });
  if (erro.status) return res.status(erro.status).json({ mensagem: erro.message });
  console.error(erro);
  res.status(500).json({ mensagem: "Erro interno do servidor." });
});

await inicializarBanco();
if (process.env.SEED !== "false") await popularSeVazio();
// de novo, depois do seed: num banco novo a conta de exemplo só passa a existir agora
await promoverAdmins();

const PORT = process.env.PORT || 3001;
if (process.env.NODE_ENV !== "test") {
  iniciarLimpeza();
  app.listen(PORT, "0.0.0.0", () => console.log(`Server rodando na porta ${PORT}`));
}
