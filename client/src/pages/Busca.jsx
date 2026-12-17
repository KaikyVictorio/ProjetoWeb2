
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Paginacao from "../components/Paginacao";
import TagTipo from "../components/TagTipo";
import { Carregando, MensagemErro } from "../components/Estado";
import { api, consulta } from "../api";
import { useApi } from "../hooks/useApi";
import Avatar from "../components/Avatar";

const POR_PAGINA = 10;

const LivroIcone = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
    <path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h8" />
  </svg>
);

const SerieIcone = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="m10 9 5 3-5 3z" />
  </svg>
);

const JogoIcone = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
    <path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3A2.5 2.5 0 0 1 17 18l-2.5-2h-5L7 18a2.5 2.5 0 0 1-3.8-.8l-1-3A4 4 0 0 1 6 9Z" />
    <path d="M7 12v4m-2-2h4m6-1h.01M17 15h.01" />
  </svg>
);

const abas = [
  { id: "obras", label: "Obras" },
  { id: "usuarios", label: "Usuários" },
];

const categorias = [
  { id: "livro", label: "Livro", Icone: LivroIcone },
  { id: "serie", label: "Série", Icone: SerieIcone },
  { id: "jogo", label: "Jogo", Icone: JogoIcone },
];

export default function Busca() {
  const [aba, setAba] = useState("obras");
  const [categoriaObra, setCategoriaObra] = useState("livro");
  const [pagina, setPagina] = useState(1);
  const [importando, setImportando] = useState(null);

  const [params] = useSearchParams();
  const navigate = useNavigate();
  const termo = (params.get("q") || "").trim();

  async function importarObra(obra) {
    try {
      setImportando(obra.id);
      const importada = await api.post("/obras/importar", obra);
      navigate(`/obras/${importada.id}`);
    } catch (erro) {
      alert(erro.message);
    } finally {
      setImportando(null);
    }
  }

  const { dados, carregando, erro, recarregar } = useApi(
    () =>
      termo
        ? Promise.all([
            api.get(`/obras${consulta({ q: termo, limite: 200 })}`),
            api.get(`/usuarios${consulta({ q: termo, limite: 200 })}`),
            api.get(`/catalogo/obras${consulta({ q: termo })}`),
          ]).then(([obras, pessoas, externas]) => ({
            obras: [
              ...obras.map((o) => ({ ...o, origem: "local" })),
              ...externas
                .filter((e) => !obras.some(
                  (o) =>
                    o.fonte === e.id.split(":")[0] &&
                    o.id_externo === e.id.split(":").slice(1).join(":")
                ))
                .map((e) => ({ ...e, origem: "externa" })),
            ],
            pessoas,
          }))
        : Promise.resolve({ obras: [], pessoas: [] }),
    [termo]
  );

  const obras = dados?.obras ?? [];
  const pessoas = dados?.pessoas ?? [];

  const normalizarTipo = (valor = "") =>
    String(valor)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const correspondencias = {
    livro: ["livro", "livros", "book", "books"],
    serie: ["serie", "series", "tv", "tv show"],
    jogo: ["jogo", "jogos", "game", "games", "videogame"],
  };

  const obrasFiltradas = obras.filter((obra) => {
    const tipo = normalizarTipo(obra.categoria ?? obra.tipo ?? "");
    return correspondencias[categoriaObra].includes(tipo);
  });

  const lista = aba === "obras" ? obrasFiltradas : pessoas;
  const total = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const atual = Math.min(pagina, total);
  const visiveis = lista.slice(
    (atual - 1) * POR_PAGINA,
    atual * POR_PAGINA
  );

  function buscar(e) {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get("q").trim();

    if (q) {
      setPagina(1);
      navigate(`/busca?q=${encodeURIComponent(q)}`);
    }
  }

  function trocarAba(id) {
    setAba(id);
    setPagina(1);
  }

  function trocarCategoria(id) {
    setCategoriaObra(id);
    setPagina(1);
  }

  function mudarPagina(n) {
    setPagina(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  let mensagem = "";

  if (!termo) {
    mensagem = "Digite algo na busca para encontrar obras e pessoas.";
  } else if (carregando && !dados) {
    mensagem = "";
  } else if (!erro && lista.length === 0) {
    mensagem = `Nenhum resultado em ${aba === "obras" ? "obras" : "usuários"} para "${termo}".`;
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10">
      <form
        key={termo}
        onSubmit={buscar}
        className="flex items-center gap-3 border-b border-black pb-3"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>

        <input
          name="q"
          type="text"
          autoComplete="off"
          defaultValue={termo}
          placeholder="Buscar obras e pessoas..."
          className="w-full bg-transparent font-mono text-lg outline-none placeholder:text-neutral-500"
        />
      </form>

      {termo && (
        <>
          <nav className="mt-6 flex justify-center gap-8 border-b border-neutral-200">
            {abas.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => trocarAba(a.id)}
                className={`relative px-2 pb-3 text-base transition-colors ${
                  aba === a.id
                    ? "font-bold text-black"
                    : "font-medium text-neutral-500 hover:text-black"
                }`}
              >
                {a.label}

                {aba === a.id && (
                  <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-black" />
                )}
              </button>
            ))}
          </nav>

          {aba === "obras" && (
            <nav
              aria-label="Filtrar obras por categoria"
              className="mt-5 flex items-center justify-center gap-5 sm:gap-10"
            >
              {categorias.map(({ id, label, Icone }) => {
                const ativo = categoriaObra === id;

                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => trocarCategoria(id)}
                    className={`group relative flex items-center gap-2 px-2 py-3 font-menu text-base transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-4 ${
                      ativo
                        ? "font-bold text-black"
                        : "font-medium text-neutral-500 hover:text-black"
                    }`}
                  >
                    <Icone />
                    <span>{label}</span>

                    <span
                      className={`absolute bottom-0 left-0 h-[4px] w-full rounded-full bg-black transition-transform duration-200 ${
                        ativo ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </button>
                );
              })}
            </nav>
          )}
        </>
      )}

      <p className="mt-5 font-mono text-sm text-neutral-600">
        {mensagem}
      </p>

      {termo && erro && (
        <MensagemErro erro={erro} onTentarDeNovo={recarregar} />
      )}

      {termo && carregando && !dados && <Carregando />}

      <ul className="mt-5 divide-y divide-dashed divide-neutral-400">
        {aba === "obras"
          ? visiveis.map((o) => (
              <li
                key={`${o.origem}-${o.id}`}
                className="flex items-center gap-4 py-4 transition hover:translate-x-1"
              >
                <div className="h-24 w-16 shrink-0 overflow-hidden border border-neutral-800 bg-neutral-300">
                  {o.imagem && (
                    <img
                      src={o.imagem}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 text-left">
                  <div className="flex flex-wrap items-center gap-3">
                    {o.origem === "externa" ? (
                      <button
                        type="button"
                        onClick={() => importarObra(o)}
                        disabled={importando === o.id}
                        className="text-left font-menu text-xl font-bold disabled:opacity-50"
                      >
                        {importando === o.id ? "Importando..." : o.titulo}
                        <span className="font-normal text-lg text-neutral-500">
                          {" "}{o.ano}
                        </span>
                      </button>
                    ) : (
                      <Link
                        to={`/obras/${o.id}`}
                        className="font-menu text-xl font-bold"
                      >
                        {o.titulo}{" "}
                        <span className="font-normal text-lg text-neutral-500">
                          {o.ano}
                        </span>
                      </Link>
                    )}

                    <TagTipo tipo={o.categoria ?? o.tipo} />
                  </div>
                </div>
              </li>
            ))
          : visiveis.map((u) => (
              <li key={u.id}>
                <Link
                  to={`/usuarios/${u.id}`}
                  className="flex items-center gap-4 py-4 transition hover:translate-x-1"
                >
                  <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-neutral-700 bg-slate-700 text-2xl font-bold text-slate-300">
                    <Avatar
                      src={u.foto}
                      nome={u.nome}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="text-left">
                    <p className="font-menu text-lg font-bold">{u.nome}</p>
                    <p className="font-mono text-sm text-neutral-500">
                      @{u.usuario}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
      </ul>

      {termo && lista.length > 0 && (
        <Paginacao
          pagina={atual}
          total={total}
          onChange={mudarPagina}
        />
      )}
    </div>
  );
}


  
