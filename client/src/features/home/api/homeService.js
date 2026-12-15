// Acesso a dados da Home.
//
// Contrato esperado de  GET {VITE_API_URL}/home  (o homeMock.js tem um exemplo completo):
//
// {
//   hero:      { eyebrow, subtitulo, titulo, descricao, cta:{label,to}, capas:[Obra x4] } | null,
//   emAlta:    [Obra],
//   destaques: { livros:[Obra], series:[Obra], jogos:[Obra] },
//   listas:    [{ id, titulo, descricao, autor:{handle,avatar}, total, curtidas, capas:[Obra] }],
//   reviews:   [{ id, usuario:{handle,avatar}, obra:Obra, nota(0-5), texto, curtidas }],
//   me:        null | { handle, avatar, bio, seguidores, seguindo,
//                       stats:{livros,series,jogos},
//                       atividades:[{ id, acao:'log'|'wishlist'|'review'|'favorito'|'lista',
//                                     tipo, obra:Obra, em:ISO-8601 }] }
// }
//
// Obra = { id, tipo:'livro'|'serie'|'jogo', titulo, ano, nota(0-10), capa:url|null, naWishlist:bool }

import { homeMock } from './homeMock';

const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

// Com VITE_USE_MOCK=true a Home usa só os dados de exemplo.
// Em desenvolvimento, se a API não responder, ela cai automaticamente nos dados de exemplo.
let usandoMock = import.meta.env.VITE_USE_MOCK === 'true';

/**
 * Único ponto de rede da Home.
 * Se o seu projeto já tem uma instância do axios (ex.: src/services/api.js), troque o corpo
 * desta função por ela e o resto da Home continua igual.
 */
async function request(path, { method = 'GET', body, signal } = {}) {
  const token = localStorage.getItem('token'); // AJUSTE: como o seu projeto guarda o login
  const res = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const erro = new Error(`HTTP ${res.status} em ${path}`);
    erro.status = res.status;
    throw erro;
  }
  return res.status === 204 ? null : res.json();
}

function normalizar(d = {}) {
  return {
    hero: d.hero ?? null,
    emAlta: d.emAlta ?? [],
    destaques: {
      livros: d.destaques?.livros ?? [],
      series: d.destaques?.series ?? [],
      jogos: d.destaques?.jogos ?? [],
    },
    listas: d.listas ?? [],
    reviews: d.reviews ?? [],
    me: d.me ?? null,
  };
}

export async function getHome({ signal } = {}) {
  if (usandoMock) return normalizar(homeMock());
  try {
    return normalizar(await request('/home', { signal }));
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    if (import.meta.env.DEV) {
      console.warn('[home] API indisponível, usando dados de exemplo:', e.message);
      usandoMock = true;
      return normalizar(homeMock());
    }
    throw e;
  }
}

/** Adiciona/remove da wishlist. AJUSTE os endpoints se os do seu back forem outros. */
export async function setWishlist(obra, ativo) {
  if (usandoMock) return;
  if (ativo) {
    await request('/wishlist', { method: 'POST', body: { obraId: obra.id, tipo: obra.tipo } });
  } else {
    await request(`/wishlist/${obra.tipo}/${obra.id}`, { method: 'DELETE' });
  }
}
