// Cliente do microsserviço de seguidores (services/social).
// Se ele estiver fora do ar, o monólito continua funcionando: o perfil abre com contadores zerados.
const url = () => process.env.SOCIAL_URL || "http://localhost:4002";
import { INTERNAL_TOKEN } from "./config.js";
import { agendarLimpeza } from "./limpeza.js";
const token = INTERNAL_TOKEN;

async function chamar(caminho, opcoes = {}) {
  const resposta = await fetch(`${url()}${caminho}`, {
    ...opcoes,
    headers: { "x-token-interno": token() },
    signal: AbortSignal.timeout(2000),
  });
  if (!resposta.ok && resposta.status !== 204) throw new Error(`HTTP ${resposta.status}`);
  return resposta.status === 204 ? null : resposta.json();
}

export async function contagens(usuarioId, visitanteId) {
  try {
    const viewer = visitanteId ? `?viewer=${visitanteId}` : "";
    return await chamar(`/interno/contagem/${usuarioId}${viewer}`);
  } catch (erro) {
    console.warn(`[social] indisponível, usando contadores zerados: ${erro.message}`);
    return { seguidores: 0, seguindo: 0, euSigo: false };
  }
}

// IDs dos usuários seguidos (retorna null se o serviço social estiver fora do ar)
export async function seguindoIds(usuarioId) {
  try {
    const { ids } = await chamar(`/interno/seguindo-ids/${usuarioId}`);
    return Array.isArray(ids) ? ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : null;
  } catch (erro) {
    console.warn(`[social] indisponível ao listar seguindo: ${erro.message}`);
    return null;
  }
}

// Conta apagada: o aviso entra na fila durável e é reenviado se o serviço estiver fora do ar
export function removerUsuario(usuarioId) {
  return agendarLimpeza("social", `/interno/usuarios/${usuarioId}`);
}
