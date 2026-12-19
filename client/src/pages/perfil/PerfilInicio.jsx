import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Orbit,
  ChartNoAxesColumnIncreasing,
  History,
  Plus,
  Ellipsis,
} from "lucide-react";

import Card from "../../components/Card";
import RotacaoAtual from "../../components/RotacaoAtual";
import Estatisticas from "../../components/Estatisticas";
import AtividadeRecente from "../../components/AtividadeRecente";
import ModalNotaRotacao from "../../components/ModalNotaRotacao";
import { Carregando, MensagemErro } from "../../components/Estado";
import { api } from "../../api";
import { useLogs } from "../../context/LogsContext";
import { useApi } from "../../hooks/useApi";
import { MAX_ROTACAO, ordemRotacao, rotacaoInfo } from "../../constants";

const botaoModal =
  "rounded-lg border-2 border-black px-3 py-1 font-mono text-sm font-bold uppercase tracking-wide text-black transition hover:translate-x-[1px] hover:translate-y-[1px]";

export default function PerfilInicio() {
  const { usuarioId, base, ehMeu } = useOutletContext();
  const { versao } = useLogs();

  const [indiceCategoria, setIndiceCategoria] = useState(0);
  const [menuMaisAberto, setMenuMaisAberto] = useState(false);
  const [modalNotaAberto, setModalNotaAberto] = useState(false);
  const [notaEditando, setNotaEditando] = useState(null);
  const [menuNotaId, setMenuNotaId] = useState(null);
  const [notaExcluindo, setNotaExcluindo] = useState(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroNota, setErroNota] = useState("");

  const menuMaisRef = useRef(null);
  const menuNotaRef = useRef(null);

  const { dados, carregando, erro, recarregar } = useApi(
    () => api.get(`/usuarios/${usuarioId}/resumo`),
    [usuarioId, versao]
  );

  const { dados: notasDados, recarregar: recarregarNotas } = useApi(
    () => api.get(`/usuarios/${usuarioId}/notas-rotacao`),
    [usuarioId]
  );

  useEffect(() => {
    if (!menuMaisAberto && menuNotaId === null) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuMaisAberto(false);
        setMenuNotaId(null);
      }
    };
    const onMouseDown = (e) => {
      if (menuMaisAberto && menuMaisRef.current && !menuMaisRef.current.contains(e.target)) {
        setMenuMaisAberto(false);
      }
      if (menuNotaId !== null && menuNotaRef.current && !menuNotaRef.current.contains(e.target)) {
        setMenuNotaId(null);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [menuMaisAberto, menuNotaId]);

  useEffect(() => {
    if (!notaExcluindo) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setNotaExcluindo(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notaExcluindo]);

  if (erro) return <Card><MensagemErro erro={erro} onTentarDeNovo={recarregar} /></Card>;
  if (!dados) return carregando ? <Card><Carregando /></Card> : null;

  const acaoAtiva = ordemRotacao[indiceCategoria];
  const tipoAtivo = rotacaoInfo[acaoAtiva].tipo;
  const notas = notasDados ?? [];
  const notasAtivas = notas.filter((n) => n.obra?.tipo === tipoAtivo).slice(0, MAX_ROTACAO);

  function aoMudarRotacao() {
    recarregar();
    recarregarNotas();
  }

  function abrirCriarNota() {
    setMenuMaisAberto(false);
    setNotaEditando(null);
    setModalNotaAberto(true);
  }

  function abrirEditarNota(nota) {
    setMenuNotaId(null);
    setNotaEditando(nota);
    setModalNotaAberto(true);
  }

  async function salvarNota({ obraId, texto }) {
    if (notaEditando) {
      await api.put(`/notas-rotacao/${notaEditando.id}`, { texto });
    } else {
      await api.post("/notas-rotacao", { obraId, texto });
    }
    recarregarNotas();
  }

  async function confirmarExclusao() {
    if (!notaExcluindo) return;
    setErroNota("");
    setExcluindo(true);
    try {
      await api.delete(`/notas-rotacao/${notaExcluindo.id}`);
      setNotaExcluindo(null);
      recarregarNotas();
    } catch (e) {
      setErroNota(e.message);
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <>
      <Card
        titulo={
          <span className="flex items-center gap-2">
            <Orbit size={19} strokeWidth={1.8} />
            Rotação atual
          </span>
        }
        acao={
          ehMeu && (
            <div ref={menuMaisRef} className="relative">
              <button
                type="button"
                aria-label="Mais opções"
                aria-haspopup="menu"
                aria-expanded={menuMaisAberto}
                onClick={() => setMenuMaisAberto((v) => !v)}
                className="grid h-8 w-8 place-items-center rounded-md text-black transition hover:bg-neutral-200"
              >
                <Plus size={20} strokeWidth={2.2} className="text-black" />
              </button>

              {menuMaisAberto && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-20 mt-1 w-60 rounded-lg border-2 border-black bg-white py-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={abrirCriarNota}
                    className="block w-full px-3 py-2 text-left font-mono text-xs font-bold text-black transition hover:bg-yellow-200"
                  >
                    Comentar sobre mídia atual
                  </button>
                </div>
              )}
            </div>
          )
        }
      >
        <RotacaoAtual
          rotacao={dados.rotacao}
          fila={dados.fila}
          base={base}
          editavel={ehMeu}
          onMudou={aoMudarRotacao}
          indice={indiceCategoria}
          onMudarIndice={setIndiceCategoria}
        />
      </Card>

      {notasAtivas.length > 0 && (
        <div className="flex flex-col gap-2">
          {notasAtivas.map((nota, i) => (
            <div key={nota.id} className="flex items-center gap-2">
              <div
                className={`relative min-w-0 flex-1 rounded-2xl border border-slate-400 bg-[radial-gradient(ellipse_at_center,#f0f0f0_35%,#fff_100%)] px-4 py-2 text-left shadow-sm ${
                  i === 0
                    ? "before:absolute before:-top-[8px] before:left-3 before:h-4 before:w-3 before:rotate-47 before:border-l before:border-t before:border-slate-400 before:bg-slate-100 before:content-['']"
                    : ""
                }`}
              >
                <p className="font-mono text-xs leading-snug text-slate-800 break-words">
                  <strong className="font-bold">
                    @{nota.usuario} sobre {nota.obra.titulo}:{" "}
                  </strong>
                  {nota.texto}
                </p>
              </div>

              {ehMeu && (
                <div
                  ref={menuNotaId === nota.id ? menuNotaRef : null}
                  className="relative shrink-0"
                >
                  <button
                    type="button"
                    aria-label="Opções do comentário"
                    aria-haspopup="menu"
                    aria-expanded={menuNotaId === nota.id}
                    onClick={() => setMenuNotaId((id) => (id === nota.id ? null : nota.id))}
                    className="grid h-7 w-7 place-items-center rounded-full text-slate-700 transition hover:bg-white/80 hover:text-black"
                  >
                    <Ellipsis size={18} />
                  </button>

                  {menuNotaId === nota.id && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full z-20 mt-1 w-32 rounded-lg border-2 border-black bg-white py-1 shadow-[4px_4px_0_0_#000]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => abrirEditarNota(nota)}
                        className="block w-full px-3 py-1.5 text-left font-mono text-xs font-bold text-black transition hover:bg-yellow-200"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuNotaId(null);
                          setErroNota("");
                          setNotaExcluindo(nota);
                        }}
                        className="block w-full px-3 py-1.5 text-left font-mono text-xs font-bold text-red-700 transition hover:bg-red-50"
                      >
                        Excluir
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="grid items-start gap-5 md:grid-cols-[2fr_1fr]">
        <Card
          titulo={
            <span className="flex items-center gap-2">
              <History size={19} strokeWidth={1.8} />
              Atividade recente
            </span>
          }
        >
          <AtividadeRecente itens={dados.atividade} />
        </Card>

        <Card
          titulo={
            <span className="flex items-center gap-2">
              <ChartNoAxesColumnIncreasing size={19} strokeWidth={1.8} />
              Estatísticas
            </span>
          }
        >
          <Estatisticas estatisticas={dados.estatisticas} />
        </Card>
      </div>

      {modalNotaAberto && (
        <ModalNotaRotacao
          rotacao={dados.rotacao}
          notasExistentes={notas}
          notaInicial={notaEditando}
          onSalvar={salvarNota}
          onClose={() => {
            setModalNotaAberto(false);
            setNotaEditando(null);
          }}
        />
      )}

      {notaExcluindo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !excluindo && setNotaExcluindo(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(400px, 100%)" }}
            className="overflow-hidden rounded-xl border-2 border-black bg-white text-left text-black shadow-[6px_6px_0_0_#000]"
          >
            <header className="border-b-2 border-neutral-300 bg-[radial-gradient(ellipse_at_center,#f0f0f0_35%,#fff_100%)] px-5 py-3">
              <h2 className="m-0! font-mono text-base! font-bold">Excluir comentário</h2>
            </header>
            <div className="space-y-3 p-5">
              <p className="font-mono text-xs text-neutral-700">
                Tem certeza que deseja excluir o comentário sobre{" "}
                <strong>{notaExcluindo.obra.titulo}</strong>?
              </p>
              {erroNota && (
                <p role="alert" className="font-mono text-xs text-red-700">
                  {erroNota}
                </p>
              )}
            </div>
            <footer className="flex justify-end gap-3 border-t-2 border-neutral-300 bg-neutral-200 px-5 py-3">
              <button
                type="button"
                disabled={excluindo}
                onClick={() => setNotaExcluindo(null)}
                className={`${botaoModal} bg-white`}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={excluindo}
                onClick={confirmarExclusao}
                className={`${botaoModal} bg-red-500 text-white shadow-[3px_3px_0_0_#000] hover:shadow-[2px_2px_0_0_#000] disabled:opacity-60`}
              >
                {excluindo ? "Excluindo..." : "Excluir"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
