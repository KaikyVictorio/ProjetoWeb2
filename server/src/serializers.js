import { db } from "./db.js";

const json = (valor, padrao) => {
  if (Array.isArray(valor) || (valor && typeof valor === "object")) return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return padrao;
  }
};

export const obraJson = (o) => ({
  id: o.id,
  titulo: o.titulo,
  ano: o.ano,
  categoria: o.categoria,
  imagem: o.imagem || null,
  autor: o.autor || "",
  generos: json(o.generos, []),
  sinopse: o.sinopse || "",
  criadoPor: o.criado_por ?? null,
  fonte: o.fonte ?? null,
  id_externo: o.id_externo ?? null,
});

// Versão enxuta para listas e capas
export const obraResumo = (o) => ({
  id: o.id,
  titulo: o.titulo,
  ano: o.ano,
  categoria: o.categoria,
  imagem: o.imagem || null,
});

export const usuarioBasico = (u) => ({
  id: u.id,
  nome: u.nome,
  usuario: u.usuario,
  foto: u.foto || "",
});

export const usuarioCompleto = (u) => ({
  ...usuarioBasico(u),
  capa: u.capa || "",
  email: u.email,
  papel: u.papel || "usuario",
  bio: u.bio || "",
  infos: json(u.infos, []),
});

export const SELECT_LOG = `
  SELECT l.*, u.usuario AS u_usuario, u.foto AS u_foto,
         o.titulo AS o_titulo, o.ano AS o_ano, o.categoria AS o_categoria, o.imagem AS o_imagem
  FROM logs l
  JOIN usuarios u ON u.id = l.usuario_id
  JOIN obras o ON o.id = l.obra_id
`;

export const logJson = (r) => ({
  id: r.id,
  tipo: r.texto ? "review" : "terminou",
  data: r.data instanceof Date ? r.data.toISOString().slice(0, 10) : r.data,
  usuario: r.u_usuario,
  usuarioId: r.usuario_id,
  foto: r.u_foto || "",
  obra: {
    id: r.obra_id,
    titulo: r.o_titulo,
    ano: r.o_ano,
    categoria: r.o_categoria,
    imagem: r.o_imagem || null,
  },
  nota: r.nota,
  texto: r.texto,
  spoiler: Boolean(r.spoiler),
  jaFeito: Boolean(r.ja_feito),
});

export async function buscarLog(id, executor = db) {
  const linha = await executor.um(`${SELECT_LOG} WHERE l.id = $1`, [id]);
  return linha ? logJson(linha) : null;
}

// Consulta e formato enxuto usados pela Home (reviews recentes e atividade de amigos)
export const SELECT_LOG_HOME = `
  SELECT l.id, l.nota, l.texto, l.spoiler, l.data, l.criado_em,
         u.id AS u_id, u.nome AS u_nome, u.usuario AS u_usuario, u.foto AS u_foto,
         o.id AS o_id, o.titulo AS o_titulo, o.ano AS o_ano, o.categoria AS o_categoria, o.imagem AS o_imagem
  FROM logs l
  JOIN usuarios u ON u.id = l.usuario_id
  JOIN obras o ON o.id = l.obra_id
`;

export const logHomeJson = (r) => ({
  id: r.id,
  nota: r.nota,
  texto: r.texto,
  spoiler: Boolean(r.spoiler),
  data: r.data instanceof Date ? r.data.toISOString().slice(0, 10) : r.data,
  criadoEm: r.criado_em instanceof Date ? r.criado_em.toISOString() : r.criado_em,
  usuario: {
    id: r.u_id,
    nome: r.u_nome,
    usuario: r.u_usuario,
    foto: r.u_foto || "",
  },
  obra: {
    id: r.o_id,
    titulo: r.o_titulo,
    ano: r.o_ano,
    tipo: r.o_categoria,
    capa: r.o_imagem || null,
  },
});

export const SELECT_NOTA_ROTACAO = `
  SELECT nr.*, u.usuario AS u_usuario,
         o.titulo AS o_titulo, o.ano AS o_ano, o.categoria AS o_categoria
  FROM notas_rotacao nr
  JOIN usuarios u ON u.id = nr.usuario_id
  JOIN obras o ON o.id = nr.obra_id
`;

export const notaRotacaoJson = (r) => ({
  id: r.id,
  usuarioId: r.usuario_id,
  usuario: r.u_usuario,
  obraId: r.obra_id,
  texto: r.texto,
  criadoEm: r.criado_em,
  atualizadoEm: r.atualizado_em,
  obra: {
    id: r.obra_id,
    titulo: r.o_titulo,
    ano: r.o_ano,
    tipo: r.o_categoria,
  },
});

export async function buscarNotaRotacao(id, executor = db) {
  const linha = await executor.um(`${SELECT_NOTA_ROTACAO} WHERE nr.id = $1`, [id]);
  return linha ? notaRotacaoJson(linha) : null;
}
