
import { getJson } from "../http.js";

function normalizar(valor) {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// filtros de conteúdo adulto.
const termosAdultos =
  /\b(nude|nudity|naked|erotic|erotica|erotismo|erotico|porn|pornography|pornographic|pornografia|pornografico|hentai|boudoir|fetish|fetishism|striptease|sexually explicit|adult content|nude photography|erotic poses|sexual poses|sensual photography|pin up)\b/;

function ehAdulto(d) {
  const texto = normalizar(
    [
      d.title,
      ...(d.subject ?? []),
    ].join(" ")
  );

  return termosAdultos.test(texto);
}

function buscaAdulta(q) {
  return termosAdultos.test(normalizar(q));
}

function pontuacao(d, consulta) {
  const titulo = normalizar(d.title);
  const busca = normalizar(consulta);

  let relevancia = 0;

  if (titulo === busca) relevancia = 100;
  else if (titulo.startsWith(busca)) relevancia = 70;
  else if (titulo.includes(busca)) relevancia = 50;
  else relevancia = 10;

  const avaliacoes = Math.log1p(d.ratings_count ?? 0) * 3;
  const media = (d.ratings_average ?? 0) * 2;

  return relevancia + avaliacoes + media;
}

function formatarLivro(d) {
  return {
    id: `ol:${d.key.replace("/works/", "")}`,
    titulo: d.title ?? "",
    ano: d.first_publish_year ?? null,
    categoria: "livro",
    imagem: d.cover_i
      ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`
      : "",
    autor: d.author_name?.[0] ?? "",
    generos: (d.subject ?? []).slice(0, 3),
    sinopse: "",
  };
}

let cacheDestaques = [];
let cacheDestaquesEm = 0;
let carregamentoDestaques = null;
const CACHE_DESTAQUES_MS = 15 * 60 * 1000;

async function obterDestaquesLivros() {
  const agora = Date.now();
  if (cacheDestaques.length && agora - cacheDestaquesEm < CACHE_DESTAQUES_MS) {
    return cacheDestaques;
  }
  if (carregamentoDestaques) return carregamentoDestaques;

  // Ranking semanal nativo da Open Library (evita timeout de sort=readinglog em todo o catálogo)
  carregamentoDestaques = getJson(
    "https://openlibrary.org/trending/weekly.json?limit=30",
    { timeoutMs: 12000 }
  )
    .then((dados) => {
      const vistos = new Set();
      const itens = [];

      for (const d of dados.works ?? []) {
        if (!d.title || !d.key || ehAdulto(d) || !d.cover_i) continue;
        const idiomas = d.language ?? [];
        if (idiomas.length && !idiomas.some((i) => i === "por" || i === "eng")) continue;

        const autor = d.author_name?.[0] ?? "";
        const chave = `${normalizar(d.title)}|${normalizar(autor)}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);

        itens.push({
          ...formatarLivro(d),
          nota: null,
        });
      }

      cacheDestaques = itens;
      cacheDestaquesEm = Date.now();
      return cacheDestaques;
    })
    .finally(() => {
      carregamentoDestaques = null;
    });

  return carregamentoDestaques;
}

export default {
  categoria: "livro",
  nome: "openlibrary",
  disponivel: () => true,

  async destaques(limite = 12) {
    const livros = await obterDestaquesLivros();
    return livros.slice(0, limite);
  },

  async buscar(q) {
    if (buscaAdulta(q)) return [];

    const params = new URLSearchParams({
      q,
      limit: "30",
      fields:
        "key,title,author_name,first_publish_year,cover_i,subject,language,ratings_count,ratings_average",
    });

    const dados = await getJson(
      `https://openlibrary.org/search.json?${params}`
    );

    const resultados = [];
    const vistos = new Set();

    const documentos = (dados.docs ?? [])
      .filter((d) => {
        const idiomas = d.language ?? [];

        const idiomaPermitido = idiomas.some(
          (idioma) => idioma === "por" || idioma === "eng"
        );

        return idiomaPermitido && !ehAdulto(d);
      })
      .sort(
        (a, b) => pontuacao(b, q) - pontuacao(a, q)
      );

    for (const d of documentos) {
      const titulo = d.title ?? "";
      const autor = d.author_name?.[0] ?? "";

      if (!titulo || !d.key) continue;

      // Evita repetir o mesmo título e autor.
      const chave = `${normalizar(titulo)}|${normalizar(autor)}`;

      if (vistos.has(chave)) continue;

      vistos.add(chave);

      resultados.push({
        id: `ol:${d.key.replace("/works/", "")}`,
        titulo,
        ano: d.first_publish_year ?? null,
        categoria: "livro",
        imagem: d.cover_i
          ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`
          : "",
        autor,
        generos: (d.subject ?? []).slice(0, 3),
        sinopse: "",
      });
    }

    return resultados;
  },
};
