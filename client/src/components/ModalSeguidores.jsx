import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import { api } from "../api";
import { useApi } from "../hooks/useApi";
import { useAuth } from "../context/AuthContext";

export default function ModalSeguidores({ usuarioId, tipo, ehMeu = false, onClose, onMudou }) {
  const { usuario: eu } = useAuth();
  const navigate = useNavigate();
  const [erroAcao, setErroAcao] = useState("");
  const [ocupado, setOcupado] = useState(null);
  const [estadoSeguir, setEstadoSeguir] = useState({});
  const alterouRef = useRef(false);

  const { dados, carregando, erro } = useApi(
    () => api.get(`/usuarios/${usuarioId}/${tipo}`),
    [usuarioId, tipo, eu?.id]
  );

  const lista = dados ?? [];
  const titulo = tipo === "seguidores" ? "Seguidores" : "Seguindo";
  const mostrarBotao = tipo === "seguindo" && ehMeu;

  const fechar = useCallback(() => {
    if (alterouRef.current) onMudou?.();
    onClose();
  }, [onClose, onMudou]);

  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") fechar();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [fechar]);

  async function alternar(u, sigoAtual) {
    if (!eu) {
      fechar();
      return navigate("/login");
    }
    setErroAcao("");
    setOcupado(u.id);
    try {
      await (sigoAtual
        ? api.delete(`/usuarios/${u.id}/seguir`)
        : api.post(`/usuarios/${u.id}/seguir`));
      setEstadoSeguir((prev) => ({ ...prev, [u.id]: !sigoAtual }));
      alterouRef.current = true;
    } catch (e) {
      setErroAcao(e.message);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 font-menu"
      onClick={fechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[70vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white text-left text-neutral-900 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
          <h2 className="m-0! font-menu! text-lg! font-semibold! text-neutral-900">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={fechar}
            aria-label="Fechar"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-xl leading-none text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
          >
            ×
          </button>
        </div>

        {erroAcao && (
          <p role="alert" className="border-b border-neutral-100 px-6 py-2.5 text-sm text-red-600">
            {erroAcao}
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {carregando && !dados ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">Carregando...</p>
          ) : erro && !dados ? (
            <p role="alert" className="px-4 py-8 text-center text-sm text-red-600">
              {String(erro?.message ?? erro)}
            </p>
          ) : lista.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-500">
              Ninguém por aqui ainda.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-100">
              {lista.map((u) => {
                const sigo = estadoSeguir[u.id] ?? u.euSigo;
                const destino = u.id === eu?.id ? "/perfil" : `/usuarios/${u.id}`;
                return (
                  <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <Link
                      to={destino}
                      onClick={fechar}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl transition hover:opacity-80"
                    >
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-slate-200">
                        <Avatar src={u.foto} nome={u.nome} className="h-full w-full" />
                      </span>
                      <span className="truncate text-sm font-medium text-neutral-800">
                        @{u.usuario}
                      </span>
                    </Link>

                    {mostrarBotao && u.id !== eu?.id && (
                      <button
                        type="button"
                        disabled={ocupado === u.id}
                        onClick={() => alternar(u, sigo)}
                        className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                          sigo
                            ? "border border-slate-300 bg-white text-neutral-800 hover:bg-neutral-100"
                            : "border border-transparent bg-gray-800 text-white hover:bg-gray-700"
                        }`}
                      >
                        {sigo ? "Seguindo" : "Seguir"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
