// Dados de EXEMPLO para desenvolver a Home sem depender do back-end.
// Mesmo formato que GET /api/home deve devolver (veja homeService.js).

const ol = (isbn) => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
const horasAtras = (n) => new Date(Date.now() - n * 3600 * 1000).toISOString();

const obra = (id, tipo, titulo, ano, nota, capa = null, naWishlist = false) => ({
  id,
  tipo,
  titulo,
  ano,
  nota,
  capa,
  naWishlist,
});

const livros = [
  obra('duna', 'livro', 'Duna', 1965, 9.1, ol('9780441172719')),
  obra('neuromancer', 'livro', 'Neuromancer', 1984, 8.4, ol('9780441569595')),
  obra('fundacao', 'livro', 'Fundação', 1951, 8.6, ol('9780553293357'), true),
  obra('1984', 'livro', '1984', 1949, 8.9, ol('9780451524935')),
  obra('o-hobbit', 'livro', 'O Hobbit', 1937, 8.8, ol('9780547928227')),
  obra('fahrenheit-451', 'livro', 'Fahrenheit 451', 1953, 8.3, ol('9781451673319')),
  obra('guia-do-mochileiro', 'livro', 'O Guia do Mochileiro das Galáxias', 1979, 8.5, ol('9780345391803')),
  obra('frankenstein', 'livro', 'Frankenstein', 1818, 8.0, ol('9780486282114')),
];

const series = [
  obra('arcane', 'serie', 'Arcane', 2021, 9.4),
  obra('twin-peaks', 'serie', 'Twin Peaks', 1990, 8.8),
  obra('the-last-of-us', 'serie', 'The Last of Us', 2023, 9.2),
  obra('severance', 'serie', 'Severance', 2022, 8.7, null, true),
  obra('dark', 'serie', 'Dark', 2017, 8.8),
  obra('black-mirror', 'serie', 'Black Mirror', 2011, 8.7),
  obra('breaking-bad', 'serie', 'Breaking Bad', 2008, 9.5),
  obra('chernobyl', 'serie', 'Chernobyl', 2019, 9.3),
];

const jogos = [
  obra('hollow-knight', 'jogo', 'Hollow Knight', 2017, 9.0),
  obra('the-witcher-3', 'jogo', 'The Witcher 3', 2015, 9.3),
  obra('celeste', 'jogo', 'Celeste', 2018, 8.9),
  obra('hades', 'jogo', 'Hades', 2020, 8.8, null, true),
  obra('stardew-valley', 'jogo', 'Stardew Valley', 2016, 8.7),
  obra('elden-ring', 'jogo', 'Elden Ring', 2022, 9.0),
  obra('disco-elysium', 'jogo', 'Disco Elysium', 2019, 8.9),
  obra('undertale', 'jogo', 'Undertale', 2015, 8.6),
];

const usuarios = {
  ana: { handle: 'ana_banana', avatar: null },
  pedro: { handle: 'pedro_m', avatar: null },
  clara: { handle: 'clara_r', avatar: null },
  lucas: { handle: 'lucas_m', avatar: null },
  bia: { handle: 'bia.lima', avatar: null },
  davi: { handle: 'davi_dev', avatar: null },
};

export function homeMock() {
  return {
    hero: {
      eyebrow: 'Destaque da semana',
      subtitulo: 'Especial Ficção Científica',
      titulo: 'Uma viagem pelos confins da imaginação e do espaço.',
      descricao: 'Curadoria especial com livros, séries e jogos que moldaram a ficção científica.',
      cta: { label: 'Explorar coleção', to: '/busca?q=ficção científica' },
      capas: [livros[1], livros[0], livros[2], jogos[0]],
    },

    emAlta: [series[0], livros[0], jogos[0], series[2], livros[1], jogos[3], series[3], livros[3]],

    destaques: {
      livros: livros.slice(0, 8),
      series: series.slice(0, 8),
      jogos: jogos.slice(0, 8),
    },

    listas: [
      {
        id: 'mundos-inesqueciveis',
        titulo: 'Mundos Inesquecíveis',
        descricao: 'Histórias que constroem universos tão completos que dá vontade de morar neles.',
        autor: usuarios.clara,
        total: 14,
        curtidas: 115,
        capas: [livros[4], jogos[1], series[7], livros[0], jogos[0]],
      },
      {
        id: 'para-o-fim-de-semana',
        titulo: 'Para o Fim de Semana',
        descricao: 'Leves, envolventes e perfeitas para maratonar sem culpa.',
        autor: usuarios.clara,
        total: 9,
        curtidas: 98,
        capas: [series[3], jogos[4], series[5], livros[6], jogos[2]],
      },
      {
        id: 'distopias-essenciais',
        titulo: 'Distopias Essenciais',
        descricao: 'Futuros sombrios que dizem muito sobre o nosso presente.',
        autor: usuarios.pedro,
        total: 11,
        curtidas: 76,
        capas: [livros[3], livros[5], series[5], series[4], livros[1]],
      },
    ],

    reviews: [
      {
        id: 'r1',
        usuario: usuarios.ana,
        obra: livros[0],
        nota: 5,
        texto: 'Uma obra-prima atemporal. Cada capítulo expande o universo e deixa a gente pensando em política, ecologia e poder por dias.',
        curtidas: 42,
      },
      {
        id: 'r2',
        usuario: usuarios.lucas,
        obra: series[0],
        nota: 5,
        texto: 'Superou todas as minhas expectativas. A animação, a trilha e o roteiro se encaixam de um jeito raro.',
        curtidas: 37,
      },
      {
        id: 'r3',
        usuario: usuarios.clara,
        obra: jogos[0],
        nota: 4.5,
        texto: 'Uma experiência fascinante do início ao fim. Difícil, mas cada área nova é uma recompensa visual.',
        curtidas: 29,
      },
      {
        id: 'r4',
        usuario: usuarios.pedro,
        obra: livros[1],
        nota: 4,
        texto: 'O vocabulário envelheceu um pouco, mas a ideia de ciberespaço continua impressionante para 1984.',
        curtidas: 18,
      },
      {
        id: 'r5',
        usuario: usuarios.bia,
        obra: series[3],
        nota: 4.5,
        texto: 'Escritório mais perturbador da TV. Terminei o episódio final com o coração acelerado.',
        curtidas: 24,
      },
      {
        id: 'r6',
        usuario: usuarios.davi,
        obra: jogos[3],
        nota: 5,
        texto: 'Raro caso em que morrer faz parte da história. Cada tentativa revela um pouco mais dos personagens.',
        curtidas: 31,
      },
    ],

    me: {
      handle: 'ana_banana',
      avatar: null,
      bio: 'you’re the universe tasting itself, reading its own code.',
      seguidores: 100,
      seguindo: 15,
      stats: { livros: 25, series: 19, jogos: 10 },
      atividades: [
        { id: 'a1', acao: 'log', tipo: 'serie', obra: series[0], em: horasAtras(2) },
        { id: 'a2', acao: 'wishlist', tipo: 'livro', obra: livros[0], em: horasAtras(5) },
        { id: 'a3', acao: 'review', tipo: 'serie', obra: series[1], em: horasAtras(26) },
      ],
    },
  };
}
