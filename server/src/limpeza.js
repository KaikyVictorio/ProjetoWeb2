// Fila durável de limpeza entre serviços.
// Quando uma conta ou obra é apagada, o monólito grava o aviso aqui ANTES de enviá-lo. Se o serviço
// de destino estiver fora do ar, o aviso fica na tabela e é reenviado com espera crescente
// (10s, 20s, 40s... até 1h) até dar certo ou esgotar as tentativas. Os DELETE /interno/... dos
// serviços são idempotentes, então reenviar nunca faz mal.
import { db } from "./db.js";
import { INTERNAL_TOKEN } from "./config.js";

const DESTINOS = {
  social: ["SOCIAL_URL", 4002],
  favoritos: ["FAVORITOS_URL", 4003],
  wishlist: ["WISHLIST_URL", 4004],
};

export const MAX_TENTATIVAS = 12;

const urlDe = (servico) => {
  const [variavel, porta] = DESTINOS[servico];
  return process.env[variavel] || `http://localhost:${porta}`;
};

async function enviar(servico, caminho) {
  const r = await fetch(`${urlDe(servico)}${caminho}`, {
    method: "DELETE",
    headers: { "x-token-interno": INTERNAL_TOKEN() },
    signal: AbortSignal.timeout(2000),
  });
  if (!r.ok && r.status !== 404) throw new Error(`HTTP ${r.status}`);
}

async function tentar({ id, servico, caminho, tentativas = 0 }) {
  try {
    await enviar(servico, caminho);
    if (id) await db.query("DELETE FROM limpezas_pendentes WHERE id = $1", [id]);
    return true;
  } catch (erro) {
    const n = tentativas + 1;
    console.warn(`[limpeza] ${servico} ${caminho} falhou (tentativa ${n}/${MAX_TENTATIVAS}): ${erro.message}`);
    if (id) {
      const espera = Math.min(10 * 2 ** (n - 1), 3600);
      await db
        .query(
          "UPDATE limpezas_pendentes SET tentativas = $2, erro = $3, proxima_em = NOW() + make_interval(secs => $4) WHERE id = $1",
          [id, n, erro.message.slice(0, 200), espera]
        )
        .catch(() => {});
    }
    return false;
  }
}

// Agenda e já tenta entregar. Nunca lança: quem apagou a conta/obra não deve falhar por causa disso.
export async function agendarLimpeza(servico, caminho) {
  let id = null;
  try {
    id = (
      await db.um("INSERT INTO limpezas_pendentes (servico, caminho) VALUES ($1, $2) RETURNING id", [servico, caminho])
    ).id;
  } catch (erro) {
    console.warn(`[limpeza] não consegui registrar na fila (${erro.message}); tentando só uma vez`);
  }
  return tentar({ id, servico, caminho });
}

// Reenvia o que está vencido. O UPDATE ... SKIP LOCKED "reserva" as linhas por 1 minuto,
// então duas instâncias do server não enviam o mesmo aviso ao mesmo tempo.
export async function processarPendentes() {
  const linhas = await db.todos(
    `UPDATE limpezas_pendentes SET proxima_em = NOW() + INTERVAL '1 minute'
     WHERE id IN (
       SELECT id FROM limpezas_pendentes
       WHERE tentativas < $1 AND proxima_em <= NOW()
       ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED
     ) RETURNING id, servico, caminho, tentativas`,
    [MAX_TENTATIVAS]
  );
  let entregues = 0;
  for (const l of linhas) if (await tentar(l)) entregues++;
  return { analisadas: linhas.length, entregues };
}

export function iniciarLimpeza(intervaloMs = 15000) {
  const timer = setInterval(() => processarPendentes().catch((e) => console.warn(`[limpeza] ${e.message}`)), intervaloMs);
  timer.unref();
  return timer;
}

// { pendentes, esgotadas } para o painel admin
export async function estadoDaFila() {
  return db.um(
    `SELECT COUNT(*) FILTER (WHERE tentativas < $1)::int AS pendentes,
            COUNT(*) FILTER (WHERE tentativas >= $1)::int AS esgotadas
     FROM limpezas_pendentes`,
    [MAX_TENTATIVAS]
  );
}

// Dá mais uma rodada de tentativas às limpezas esgotadas (ação manual do admin)
export async function reenviarEsgotadas() {
  const { rowCount } = await db.query(
    "UPDATE limpezas_pendentes SET tentativas = 0, proxima_em = NOW() WHERE tentativas >= $1",
    [MAX_TENTATIVAS]
  );
  const resultado = await processarPendentes();
  return { reiniciadas: rowCount, ...resultado };
}
