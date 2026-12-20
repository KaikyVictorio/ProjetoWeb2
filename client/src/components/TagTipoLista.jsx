const ESTILOS = {
  livro: { texto: "livro", cls: "bg-livro text-white" },
  serie: { texto: "série", cls: "bg-serie" },
  jogo: { texto: "jogo", cls: "bg-jogo" },
  mista: { texto: "mista", cls: "bg-neutral-200" },
};

export default function TagTipoLista({ tipo, className = "" }) {
  const e = ESTILOS[tipo];
  if (!e) return null;
  return (
    <span
      className={`inline-block rounded-full border border-neutral-800 px-2.5 py-0.5 font-menu text-[11px] font-bold uppercase tracking-wide text-black ${e.cls} ${className}`}
    >
      {e.texto}
    </span>
  );
}