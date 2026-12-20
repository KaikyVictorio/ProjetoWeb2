// Acesso a dados reais da Home usando o cliente HTTP padrão (src/api.js).
import { api } from '../../../api';

// Normaliza item do catálogo externo mantendo os campos originais para importação
export function normalizarObraCatalogo(o, idsLocais = new Map()) {
  const idExterno = String(o.id);
  return {
    id: idExterno,
    localId: idsLocais.get(idExterno) ?? null,
    tipo: o.categoria,
    categoria: o.categoria,
    titulo: o.titulo,
    ano: o.ano ?? null,
    nota: o.nota ?? null,
    capa: o.imagem || null,
    imagem: o.imagem || null,
    autor: o.autor ?? '',
    generos: o.generos ?? [],
    sinopse: o.sinopse ?? '',
    naWishlist: false,
  };
}

// Intercala itens mais populares de cada categoria para montar a seção "Em alta"
function intercalarDestaques(livros, series, jogos, max = 12) {
  const emAlta = [];
  const maior = Math.max(livros.length, series.length, jogos.length);
  for (let i = 0; i < maior && emAlta.length < max; i++) {
    for (const grupo of [livros, series, jogos]) {
      if (grupo[i] && emAlta.length < max) emAlta.push(grupo[i]);
    }
  }
  return emAlta;
}

export async function carregarDestaques(limite = 12) {
  const [catalogoRes, locaisRes] = await Promise.allSettled([
    api.get(`/catalogo/destaques?limite=${limite}`),
    api.get('/obras?origem=externa&limite=200'),
  ]);

  if (catalogoRes.status === 'rejected') {
    throw catalogoRes.reason;
  }

  // Mapeia obras já importadas no banco para linkar direto em /obras/:id
  const idsLocais = new Map();
  if (locaisRes.status === 'fulfilled' && Array.isArray(locaisRes.value)) {
    for (const o of locaisRes.value) {
      if (o.fonte && o.id_externo) {
        idsLocais.set(`${o.fonte}:${o.id_externo}`, o.id);
      }
    }
  }

  const dados = catalogoRes.value ?? {};
  const livros = (dados.livros ?? []).map((o) => normalizarObraCatalogo(o, idsLocais));
  const series = (dados.series ?? []).map((o) => normalizarObraCatalogo(o, idsLocais));
  const jogos = (dados.jogos ?? []).map((o) => normalizarObraCatalogo(o, idsLocais));

  return {
    emAlta: intercalarDestaques(livros, series, jogos, limite),
    destaques: { livros, series, jogos },
  };
}

export function carregarListasRecentes() {
  return api.get('/listas?limite=3');
}

export function carregarReviewsRecentes() {
  return api.get('/logs/reviews-recentes?limite=3');
}

export function carregarAtividadeAmigos() {
  return api.get('/usuarios/me/atividade-amigos?limite=7');
}

export function carregarResumoUsuario(usuarioId) {
  return api.get(`/usuarios/${usuarioId}/resumo`);
}

export async function importarObraCatalogo(obra) {
  if (obra.localId) return { id: obra.localId };
  return api.post('/obras/importar', {
    id: obra.id,
    titulo: obra.titulo,
    ano: obra.ano,
    categoria: obra.categoria ?? obra.tipo,
    imagem: obra.imagem ?? obra.capa ?? '',
    autor: obra.autor ?? '',
    generos: obra.generos ?? [],
    sinopse: obra.sinopse ?? '',
  });
}

export async function setWishlist(obra, ativo) {
  const obraId = obra.localId ?? (await importarObraCatalogo(obra)).id;
  if (ativo) {
    await api.post('/me/wishlist', { obraId });
  } else {
    await api.delete(`/me/wishlist/${obraId}`);
  }
}
