export default function Card({ titulo, acao, children, className = "" }) {
  return (
    <section
      className={`rounded-xl border border-slate-300 font-mono bg-white ${acao ? "overflow-visible" : "overflow-hidden"} ${className}`}
    >
      {titulo && (
        <div className="flex items-center justify-between rounded-t-xl border-b border-slate-300 bg-[radial-gradient(ellipse_at_center,#f0f0f0_35%,#fff_100%)]! pr-4">
          <h3 className="py-3 font-semibold text-left pl-5 text-[18px] uppercase text-[#242424]">
            {titulo}
          </h3>
          {acao}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}