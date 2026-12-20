import { getJson } from "../http.js";

// Mangás via Jikan (API pública do MyAnimeList). Entram na categoria "livro" com o gênero "Mangá",
// igual aos mangás que já existem no acervo.
const GENEROS_ADULTOS = /^(hentai|erotica|ecchi)$/i;

function ehAdulto(m) {
  const nomes = [...(m.genres ?? []), ...(m.explicit_genres ?? []), ...(m.themes ?? []), ...(m.demographics ?? [])]
    .map((g) => g.name ?? "");
  return nomes.some((n) => GENEROS_ADULTOS.test(n)) || m.rating === "Rx";
}

export default {
  categoria: "livro",
  nome: "jikan",
  disponivel: () => true,

  async buscar(q) {
    const params = new URLSearchParams({
      q,
      limit: "20",
      sfw: "true",
      order_by: "members",
      sort: "desc",
    });

    const dados = await getJson(`https://api.jikan.moe/v4/manga?${params}`);

    return (dados.data ?? [])
      .filter((m) => m.mal_id && (m.title_english || m.title) && !ehAdulto(m))
      .map((m) => ({
        id: `jikan:${m.mal_id}`,
        titulo: m.title_english || m.title,
        ano: m.published?.prop?.from?.year ?? null,
        categoria: "livro",
        imagem: m.images?.jpg?.image_url ?? "",
        autor: (m.authors ?? []).map((a) => a.name).join(", "),
        generos: ["Mangá", ...(m.genres ?? []).map((g) => g.name)].slice(0, 4),
        sinopse: (m.synopsis ?? "").trim(),
      }));
  },
};
