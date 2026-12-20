import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import ListaCard from "../components/ListaCard";
import { Carregando, MensagemErro } from "../components/Estado";
import { api } from "../api";
import { useApi } from "../hooks/useApi";

export default function Listas() {
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setTermo(busca.trim()), 350);
    return () => clearTimeout(t);
  }, [busca]);

  const { dados, carregando, erro, recarregar } = useApi(
    () =>
      api.get(
        termo
          ? `/listas?limite=60&q=${encodeURIComponent(termo)}`
          : "/listas?limite=12"
      ),
    [termo]
  );
  const recentes = dados ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="mb-0 mt-10! pb-6 text-left font-menu font-bold text-[55px] tracking-wide">
        Listas da comunidade
      </p>

      <div className="relative mb-8 w-full">
        <Search
          size={22}
          className="pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 text-neutral-500"
        />
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar lista por título"
          className="w-full rounded-none border-0 border-b border-neutral-500 bg-transparent py-3 pl-9 pr-2 font-mono text-lg outline-none transition-colors focus:border-neutral-700"
        />
      </div>

      <h2 className="mb-10! font-bold! text-left font-menu tracking-wide text-[30px]!">
        {termo ? `Resultados para "${termo}":` : "Mais recentes:"}
      </h2>

      {erro && <MensagemErro erro={erro} onTentarDeNovo={recarregar} />}
      {carregando && !dados && <Carregando />}
      {dados && recentes.length === 0 && (
        <p className="text-slate-400">
          {termo ? "Nenhuma lista encontrada." : "Nenhuma lista criada ainda."}
        </p>
      )}

      <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 md:grid-cols-4">
        {!termo && (
          <Link
            to="/listas/nova"
            className="flex min-h-[300px] flex-col items-center justify-center gap-3.5 rounded-[18px] border-1 border border-[#e1e2e6] bg-[#fffff] p-6 text-center text-neutral-900 transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#FFC800]/25"
          >
            <span className="grid h-13 w-13 place-items-center rounded-full border-[1.5px] border-neutral-900 bg-[#FFC800] shadow-[3px_3px_0_#111]">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <span className="font-menu text-xl font-extrabold tracking-tight">Comece a sua lista</span>
          </Link>
        )}

        {recentes.map((l) => (
          <ListaCard key={l.id} lista={l} />
        ))}
      </div>
    </div>
  );
}