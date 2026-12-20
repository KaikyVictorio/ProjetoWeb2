
import { getJson } from "../http.js";

const termosAdultos =
  /\b(erotica|erotic|pornography|pornographic|hentai|adult content|explicit sexual content)\b/i;

function ehAdulto(show) {
  const generos = (show.genres ?? []).join(" ");
  const texto = `${show.name ?? ""} ${show.summary ?? ""} ${generos}`;

  return (
    /\b(adult|erotica|pornography|hentai)\b/i.test(generos) ||
    termosAdultos.test(texto)
  );
}

let cacheDestaques = [];
let cacheDestaquesEm = 0;
let carregamentoDestaques = null;
const CACHE_DESTAQUES_MS = 15 * 60 * 1000;

function formatarSerie(show) {
  return {
    id: `tvmaze:${show.id}`,
    titulo: show.name,
    ano: show.premiered
      ? Number(show.premiered.slice(0, 4))
      : null,
    categoria: "serie",
    imagem: show.image?.medium ?? "",
    autor: "",
    generos: show.genres ?? [],
    sinopse: show.summary
      ? show.summary.replace(/<[^>]*>/g, "").trim()
      : "",
    nota: show.rating?.average ?? null,
  };
}

async function obterDestaquesSeries() {
  const agora = Date.now();
  if (cacheDestaques.length && agora - cacheDestaquesEm < CACHE_DESTAQUES_MS) {
    return cacheDestaques;
  }
  if (carregamentoDestaques) return carregamentoDestaques;

  // TVMaze fornece `weight` (popularidade) e `rating.average` em /shows
  carregamentoDestaques = getJson("https://api.tvmaze.com/shows?page=0", {
    timeoutMs: 12000,
  })
    .then((dados) => {
      cacheDestaques = (Array.isArray(dados) ? dados : [])
        .filter((show) => show?.name && show.image?.medium && !ehAdulto(show))
        .sort(
          (a, b) =>
            (b.weight ?? 0) - (a.weight ?? 0) ||
            (b.rating?.average ?? 0) - (a.rating?.average ?? 0)
        )
        .map(formatarSerie);
      cacheDestaquesEm = Date.now();
      return cacheDestaques;
    })
    .finally(() => {
      carregamentoDestaques = null;
    });

  return carregamentoDestaques;
}

export default {
  categoria: "serie",
  nome: "tvmaze",

  disponivel: () => true,

  async destaques(limite = 12) {
    const series = await obterDestaquesSeries();
    return series.slice(0, limite);
  },

  async buscar(q) {
    const params = new URLSearchParams({ q });

    const dados = await getJson(
      `https://api.tvmaze.com/search/shows?${params}`
    );

    return dados
      .filter(({ show }) => !ehAdulto(show))
      .sort((a, b) => {
        const relevancia = (b.score ?? 0) - (a.score ?? 0);

        if (relevancia !== 0) return relevancia;

        return (
          (b.show.rating?.average ?? 0) -
          (a.show.rating?.average ?? 0)
        );
      })
      .map(({ show }) => ({
        id: `tvmaze:${show.id}`,
        titulo: show.name,
        ano: show.premiered
          ? Number(show.premiered.slice(0, 4))
          : null,
        categoria: "serie",
        imagem: show.image?.medium ?? "",
        autor: "",
        generos: show.genres ?? [],
        sinopse: show.summary
          ? show.summary.replace(/<[^>]*>/g, "").trim()
          : "",
      }));
  },
};
