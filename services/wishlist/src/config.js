// Segredos compartilhados entre os serviços.
// Em desenvolvimento/testes há um valor padrão; em produção (NODE_ENV=production) a
// variável é obrigatória e o valor padrão de desenvolvimento é recusado.
const emProducao = process.env.NODE_ENV === "production";

export function segredoObrigatorio(nome, padraoDev) {
  const valor = (process.env[nome] ?? "").trim();

  if (emProducao) {
    if (!valor) throw new Error(`[config] ${nome} é obrigatório em produção.`);
    if (valor === padraoDev) throw new Error(`[config] ${nome} não pode usar o valor padrão de desenvolvimento em produção.`);
    if (valor.length < 16) throw new Error(`[config] ${nome} é curto demais (mínimo de 16 caracteres).`);
    return valor;
  }

  if (!valor) {
    console.warn(`[aviso] ${nome} não definido: usando valor de desenvolvimento.`);
    return padraoDev;
  }
  return valor;
}

// Resolvidos uma vez só (o aviso de desenvolvimento aparece uma única vez).
const guardado = {};
const unico = (nome, padrao) => () => (guardado[nome] ??= segredoObrigatorio(nome, padrao));

export const JWT_SECRET = unico("JWT_SECRET", "segredo-de-desenvolvimento");
export const INTERNAL_TOKEN = unico("INTERNAL_TOKEN", "token-interno-dev");
