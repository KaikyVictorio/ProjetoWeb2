// Constantes e funções auxiliares da Home.

/** Tipos de obra: rótulo, cores e ícone. Para adicionar um tipo novo, basta incluir aqui. */
export const TIPOS = {
  livro: { singular: 'livro', plural: 'Livros', chip: '#CFC9F7', cor: '#8B7CF6', icon: 'book' },
  serie: { singular: 'série', plural: 'Séries', chip: '#F8DC7A', cor: '#F5C518', icon: 'tv' },
  jogo: { singular: 'jogo', plural: 'Jogos', chip: '#F6BFA8', cor: '#2BC2C4', icon: 'gamepad' },
  filme: { singular: 'filme', plural: 'Filmes', chip: '#B9DDF2', cor: '#4C9BD6', icon: 'film' },
};

/**
 * Caminhos das páginas. AJUSTE AQUI para bater com as rotas do seu router.
 * É o único lugar da Home que "conhece" as URLs do site.
 */
export const ROTAS = {
  obra: (o) => `/obras/${o.localId ?? o.id}`,
  lista: (l) => `/listas/${l.id}`,
  listas: '/listas',
  perfil: (id, meuId) => (meuId && Number(id) === Number(meuId) ? '/perfil' : `/usuarios/${id}`),
  editarPerfil: '/perfil/editar',
  review: (r) => `/obras/${r.obra.id}#review-${r.id}`,
  emAlta: '/busca',
  tipo: (tipo) => `/busca?tipo=${tipo}`,
  login: '/login',
};

/** Chave única de uma obra (usada na wishlist local). */
export const chaveObra = (o) => `${o.tipo}:${o.id}`;

/** Matiz (0-359) estável a partir de um texto — usado nas capas sem imagem e nos avatares. */
export const matiz = (texto = '') =>
  [...texto].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 360, 7);

export const gradienteDaCapa = (titulo) => {
  const h = matiz(titulo);
  return `linear-gradient(160deg, hsl(${h} 55% 40%), hsl(${(h + 45) % 360} 60% 20%))`;
};

const ARTIGO_E_PARTICIPIO = {
  livro: ['um livro', 'lido'],
  serie: ['uma série', 'assistida'],
  jogo: ['um jogo', 'jogado'],
  filme: ['um filme', 'assistido'],
};

/** Texto da linha "Minha atividade", ex.: "Você marcou uma série como assistida". */
export function textoAtividade({ acao, tipo }) {
  const [artigo, participio] = ARTIGO_E_PARTICIPIO[tipo] ?? ['uma obra', 'registrada'];
  switch (acao) {
    case 'log':
      return `Você marcou ${artigo} como ${participio}`;
    case 'wishlist':
      return 'Você adicionou à wishlist';
    case 'review':
      return `Você avaliou ${artigo}`;
    case 'favorito':
      return 'Você favoritou';
    case 'lista':
      return 'Você adicionou a uma lista';
    default:
      return 'Você interagiu com';
  }
}

/** Converte data ISO ou AAAA-MM-DD sem deslocar um dia pelo fuso horário. */
export function dataDoLog(valor) {
  if (!valor) return new Date(NaN);
  if (typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return new Date(`${valor}T12:00:00`);
  }
  return new Date(valor);
}

/** "há 2 horas", "há 1 dia"... */
export function tempoRelativo(iso) {
  const data = dataDoLog(iso);
  if (Number.isNaN(data.getTime())) return '';
  const seg = Math.max(0, Math.round((Date.now() - data.getTime()) / 1000));
  if (seg < 60) return 'agora mesmo';
  const min = Math.floor(seg / 60);
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} ${h === 1 ? 'hora' : 'horas'}`;
  const d = Math.floor(h / 24);
  if (d <= 30) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  return data.toLocaleDateString('pt-BR');
}
