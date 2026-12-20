import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Card from "../components/Card";
import { Carregando, MensagemErro } from "../components/Estado";
import { api } from "../api";
import { nomeCategoria } from "../constants";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";
import { useBuscaObras } from "../hooks/useBuscaObras";

const campo =
  "w-full rounded-md border-2 border-black bg-white p-2 text-sm outline-none focus:ring-2 focus:ring-yellow-300";

const botao =
  "rounded-sm border px-3 py-2 font-mono text-sm font-bold uppercase transition hover:translate-x-[1px] hover:translate-y-[1px]";

function Formulario({ lista }) {
  const navigate = useNavigate();
  const editando = Boolean(lista);

  const [titulo, setTitulo] = useState(lista?.titulo ?? "");
  const [descricao, setDescricao] = useState(lista?.descricao ?? "");
  const [escolhidas, setEscolhidas] = useState(lista?.obras ?? []);
  const [busca, setBusca] = useState("");
  const [selecionada, setSelecionada] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const { resultados: encontrados } = useBuscaObras(busca, { limite: 15 });
  const ids = escolhidas.map((o) => String(o.id));
  const chavesExternas = new Set(
    escolhidas
      .filter((o) => o.fonte && o.id_externo)
      .map((o) => `${o.fonte}:${o.id_externo}`)
  );
  const resultados = encontrados.filter(
    (o) => !ids.includes(String(o.id)) && !chavesExternas.has(String(o.id))
  );
  const mostrarResultados = busca.trim() && !selecionada;

  function digitar(e) {
    setBusca(e.target.value);
    setSelecionada(null);
  }

  function escolher(obra) {
    setSelecionada(obra);
    setBusca(obra.titulo);
  }

  function adicionar() {
    if (!selecionada) return;
    setEscolhidas((atual) =>
      atual.some((o) => String(o.id) === String(selecionada.id))
        ? atual
        : [selecionada, ...atual]
    );
    setSelecionada(null);
    setBusca("");
  }

  function remover(id) {
    setEscolhidas((atual) => atual.filter((o) => o.id !== id));
  }

  async function salvar(e) {
    e.preventDefault();
    if (!titulo.trim()) {
      setErro("Informe o nome da lista.");
      return;
    }
    if (escolhidas.length === 0) {
      setErro("Adicione pelo menos 1 obra à lista.");
      return;
    }

    setErro("");
    setSalvando(true);
    try {
      const resolvidas = await Promise.all(
        escolhidas.map((o) =>
          String(o.id).includes(":") ? api.post("/obras/importar", o) : Promise.resolve(o)
        )
      );
      const obraIds = [...new Set(resolvidas.map((o) => Number(o.id)))];
      const dados = { titulo: titulo.trim(), descricao: descricao.trim(), obraIds };

      if (editando) {
        await api.put(`/listas/${lista.id}`, dados);
        navigate(`/listas/${lista.id}`);
      } else {
        const criada = await api.post("/listas", dados);
        navigate(`/listas/${criada.id}`);
      }
    } catch (e2) {
      setErro(e2.message);
      setSalvando(false);
    }
  }

  async function excluir() {
    setErro("");
    try {
      await api.delete(`/listas/${lista.id}`);
      navigate("/perfil/listas");
    } catch (e) {
      setErro(e.message);
      setConfirmando(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl py-10">
      <Card>
        <p className="mb-5! border-b border-black pb-2 text-left font-menu font-bold text-[26px] tracking-wide">
          {editando ? "Editar lista" : "Nova lista"}
        </p>

        <form onSubmit={salvar} className="space-y-5 text-left">
          <label className="block">
            <span className="mb-1 block font-mono text-sm">Nome</span>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={46}
              required
              placeholder="Ex.: Jogos para zerar em um fim de semana"
              className={campo}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-mono">Descrição</span>
            <textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={4}
              maxLength={200}
              placeholder="Conte um pouco sobre esta lista (opcional)"
              className={`${campo} resize-none`}
            />
          </label>

          <div>
            <span className="mb-1 block font-mono text-sm">Obras</span>

            <div className="flex items-start gap-2">
              <div className="relative flex-1">
                <input
                  value={busca}
                  onChange={digitar}
                  autoComplete="off"
                  placeholder="Buscar livro, série ou jogo..."
                  className={campo}
                />

                {mostrarResultados && (
                  <ul className="mt-1 max-h-[220px] overflow-y-auto border-2 border-black bg-white">
                    {resultados.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-neutral-500">Nada encontrado.</li>
                    ) : (
                      resultados.map((o) => (
                        <li key={o.id}>
                          <button
                            type="button"
                            onClick={() => escolher(o)}
                            className="block h-9 w-full px-3 text-left text-xs hover:bg-neutral-100"
                          >
                            <strong>{o.titulo}</strong> {o.ano}{" "}
                            <span className="text-neutral-500">({nomeCategoria[o.categoria]})</span>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={adicionar}
                disabled={!selecionada}
                className={`${botao} border-slate-300 bg-gray-700 text-white shadow-[2px_1px_0_0_#554769] disabled:opacity-40 disabled:hover:translate-x-0 disabled:hover:translate-y-0`}
              >
                adicionar
              </button>
            </div>

            {escolhidas.length === 0 ? (
              <p className="mt-4 text-sm text-neutral-500">Nenhuma obra adicionada ainda.</p>
            ) : (
              <ul className="mt-4 divide-y divide-dashed divide-neutral-400 border-y border-neutral-400">
                {escolhidas.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 py-2">
                    <div className="h-[60px] w-10 shrink-0 overflow-hidden border border-neutral-700 bg-neutral-300">
                      {o.imagem && (
                        <img
                          src={o.imagem}
                          alt=""
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      )}
                    </div>

                    <p className="min-w-0 flex-1 font-mono text-sm">
                      <strong>{o.titulo}</strong> <span className="text-neutral-500">{o.ano}</span>
                    </p>

                    <button
                      type="button"
                      onClick={() => remover(o.id)}
                      aria-label={`Remover ${o.titulo}`}
                      className="shrink-0 p-1 text-neutral-500 transition hover:text-red-600"
                    >
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="M19 6l-1 14H6L5 6" />
                        <path d="M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={salvando}
                className={`${botao} p-2! border-black bg-yellow-300 text-black shadow-[2px_2px_0_0_#666] disabled:opacity-60`}
              >
                {salvando ? "salvando..." : "salvar"}
              </button>
              <Link
                to={editando ? `/listas/${lista.id}` : "/perfil/listas"}
                className={`${botao} p-2! border-black bg-white text-black`}
              >
                cancelar
              </Link>
            </div>

            {editando &&
              (confirmando ? (
                <span className="flex items-center gap-2 font-mono text-sm">
                  Excluir mesmo?
                  <button type="button" onClick={excluir} className={`${botao} border-black bg-red-500 text-white`}>
                    sim
                  </button>
                  <button type="button" onClick={() => setConfirmando(false)} className={`${botao} border-black bg-white text-black`}>
                    não
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmando(true)}
                  className={`${botao} border-black bg-white text-red-600 hover:bg-red-50`}
                >
                  excluir lista
                </button>
              ))}
          </div>
        </form>
      </Card>
    </div>
  );
}

function Aviso({ children }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <Card>
        {children}
        <Link to="/listas" className="font-mono text-sm underline">voltar às listas</Link>
      </Card>
    </div>
  );
}

// Edição: busca a lista e só deixa abrir se for da própria pessoa
function EditarLista({ id }) {
  const { usuario } = useAuth();
  const { dados: lista, carregando, erro, recarregar } = useApi(() => api.get(`/listas/${id}`), [id]);

  if (carregando && !lista) return <Aviso><Carregando /></Aviso>;
  if (erro || !lista) return <Aviso><MensagemErro erro={erro || "Lista não encontrada."} onTentarDeNovo={recarregar} /></Aviso>;
  if (lista.autor.id !== usuario.id) return <Aviso><p className="font-mono">Você só pode editar as suas listas.</p></Aviso>;

  return <Formulario key={lista.id} lista={lista} />;
}

export default function ListaForm() {
  const { id } = useParams();
  return id ? <EditarLista id={id} /> : <Formulario key="nova" lista={null} />;
}
