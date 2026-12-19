import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import TagTipo from "./TagTipo";
import { MAX_ROTACAO } from "../constants";

const botao =
  "rounded-lg border-2 border-black px-3 py-1 font-mono text-sm font-bold uppercase tracking-wide text-black transition hover:translate-x-[1px] hover:translate-y-[1px]";

export default function ModalNotaRotacao({
  rotacao,
  notasExistentes,
  notaInicial = null,
  onSalvar,
  onClose,
}) {
  const editando = Boolean(notaInicial);
  const [obraId, setObraId] = useState(notaInicial ? String(notaInicial.obra.id) : "");
  const [texto, setTexto] = useState(notaInicial?.texto ?? "");
  const [selectAberto, setSelectAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const selectRef = useRef(null);

  const opcoes = useMemo(() => {
    const todas = [
      ...(rotacao?.lendo ?? []),
      ...(rotacao?.jogando ?? []),
      ...(rotacao?.assistindo ?? []),
    ];
    return todas.map((o) => ({
      ...o,
      tipo: o.tipo ?? o.categoria,
    }));
  }, [rotacao]);

  const idsComNota = useMemo(
    () => new Set(notasExistentes.map((n) => n.obraId ?? n.obra?.id)),
    [notasExistentes]
  );

  const contagemPorCategoria = useMemo(() => {
    const mapa = { livro: 0, serie: 0, jogo: 0 };
    for (const n of notasExistentes) {
      const t = n.obra?.tipo;
      if (t in mapa) mapa[t] += 1;
    }
    return mapa;
  }, [notasExistentes]);

  const obraSelecionada = editando
    ? notaInicial.obra
    : opcoes.find((o) => String(o.id) === obraId) ?? null;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (selectAberto) {
        e.stopPropagation();
        setSelectAberto(false);
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectAberto, onClose]);

  useEffect(() => {
    if (!selectAberto) return;
    const onClickFora = (e) => {
      if (selectRef.current && !selectRef.current.contains(e.target)) {
        setSelectAberto(false);
      }
    };
    document.addEventListener("mousedown", onClickFora);
    return () => document.removeEventListener("mousedown", onClickFora);
  }, [selectAberto]);

  function motivoBloqueio(opcao) {
    if (idsComNota.has(opcao.id)) return "já comentada";
    if ((contagemPorCategoria[opcao.tipo] ?? 0) >= MAX_ROTACAO) return "limite atingido";
    return null;
  }

  async function enviar(e) {
    e.preventDefault();
    setErro("");

    if (!editando && !obraId) {
      setErro("Selecione uma obra da rotação atual.");
      return;
    }

    const limpo = texto.trim();
    if (!limpo) {
      setErro("Escreva um comentário.");
      return;
    }
    if (limpo.length > 200) {
      setErro("O comentário deve ter no máximo 200 caracteres.");
      return;
    }

    setSalvando(true);
    try {
      await onSalvar({
        obraId: editando ? notaInicial.obra.id : Number(obraId),
        texto: limpo,
      });
      onClose();
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        onSubmit={enviar}
        onClick={(e) => e.stopPropagation()}
        style={{ width: "min(520px, 100%)" }}
        className="flex flex-col overflow-visible rounded-xl border-2 border-black bg-white text-left text-black shadow-[6px_6px_0_0_#000]"
      >
        <header className="flex shrink-0 items-center justify-between rounded-t-[10px] border-b-2 border-neutral-300 bg-[radial-gradient(ellipse_at_center,#f0f0f0_35%,#fff_100%)] px-5 py-3">
          <h2 className="m-0! font-mono text-base! font-bold leading-snug">
            {editando ? "Editar comentário sobre mídia atual" : "Adicionar comentário sobre mídia atual"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="ml-3 shrink-0 text-2xl leading-none">
            ×
          </button>
        </header>

        <div className="space-y-4 p-5">
          <p className="font-menu text-sm text-neutral-700 py-2">
            Deixe seus amigos saberem o que está achando de suas mídias atuais
          </p>

          <div ref={selectRef} className="relative">
            <label className="mb-1 block font-mono text-xs font-bold uppercase text-neutral-700">
              Mídia da rotação
            </label>

            <button
              type="button"
              disabled={editando}
              aria-haspopup="listbox"
              aria-expanded={selectAberto}
              onClick={() => !editando && setSelectAberto((v) => !v)}
              className="flex w-full items-center justify-between gap-3 rounded-md border-2 border-black bg-white px-3 py-2 text-left font-mono text-sm transition focus:outline-none focus:ring-2 focus:ring-yellow-300 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:opacity-80"
            >
              {obraSelecionada ? (
                <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <span className="truncate">
                    <strong>{obraSelecionada.titulo}</strong>{" "}
                    {obraSelecionada.ano && (
                      <span className="text-neutral-500">{obraSelecionada.ano}</span>
                    )}
                  </span>
                  <TagTipo tipo={obraSelecionada.tipo} className="shrink-0" />
                </span>
              ) : (
                <span className="text-neutral-500">Selecione uma obra...</span>
              )}
              {!editando && <ChevronDown size={16} className="shrink-0 text-black" />}
            </button>

            {!editando && selectAberto && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-md border-2 border-black bg-white shadow-[4px_4px_0_0_#000] divide-y divide-neutral-200"
              >
                {opcoes.length === 0 ? (
                  <li className="px-3 py-2 font-mono text-xs text-neutral-500">
                    Nenhuma obra na rotação atual.
                  </li>
                ) : (
                  opcoes.map((opcao) => {
                    const bloqueio = motivoBloqueio(opcao);
                    const selecionada = String(opcao.id) === obraId;
                    return (
                      <li key={opcao.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selecionada}
                          disabled={Boolean(bloqueio)}
                          onClick={() => {
                            setObraId(String(opcao.id));
                            setSelectAberto(false);
                            setErro("");
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left font-mono text-sm transition ${
                            bloqueio
                              ? "cursor-not-allowed bg-neutral-50 text-neutral-400"
                              : selecionada
                              ? "bg-yellow-100 text-black"
                              : "hover:bg-neutral-100 text-black"
                          }`}
                        >
                          <span className="min-w-0 truncate">
                            <strong>{opcao.titulo}</strong>{" "}
                            {opcao.ano && (
                              <span className={bloqueio ? "text-neutral-400" : "text-neutral-500"}>
                                {opcao.ano}
                              </span>
                            )}
                            {bloqueio && (
                              <span className="ml-2 text-[11px] uppercase">({bloqueio})</span>
                            )}
                          </span>
                          <TagTipo tipo={opcao.tipo} className={`shrink-0 ${bloqueio ? "opacity-50" : ""}`} />
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            )}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between font-mono text-xs">
              <label htmlFor="nota-rotacao-texto" className="font-bold uppercase text-neutral-700">
                Comentário
              </label>
              <span className={texto.length >= 200 ? "font-bold text-red-700" : "text-neutral-500"}>
                {texto.length}/200
              </span>
            </div>
            <textarea
              id="nota-rotacao-texto"
              rows={4}
              maxLength={200}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="O que você está achando?"
              className="block w-full resize-none rounded-md border-2 border-black bg-white p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-yellow-300"
            />
          </div>

          {erro && (
            <p role="alert" className="font-mono text-xs text-red-700">
              {erro}
            </p>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-3 rounded-b-[10px] border-t-2 border-neutral-300 bg-neutral-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className={`${botao} bg-white`}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando}
            className={`${botao} bg-yellow-300 shadow-[3px_3px_0_0_#000] hover:shadow-[2px_2px_0_0_#000] disabled:opacity-60`}
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </footer>
      </form>
    </div>
  );
}
