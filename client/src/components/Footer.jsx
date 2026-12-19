
import { Link } from "react-router-dom";

const LINKS = [
  { texto: "Sobre", to: "/sobre" },
  { texto: "Termos", to: "/termos" },
  { texto: "Ajuda", to: "/ajuda" },
];

const COLUNAS = "1fr 1fr 1fr";

export default function Footer() {
  return (
    <footer className="bg-white/50 font-menu">
      <div className="h-px w-full bg-linear-to-r from-transparent via-neutral-300 to-transparent" />

      <div
        className="mx-auto grid max-w-5xl items-center gap-4 px-4 py-4"
        style={{
          gridTemplateColumns: COLUNAS,
        }}
      >
        <div className="flex justify-start">
          <Link to="/" aria-label="Início" className="shrink-0">
            <img
              src="/estante virtual.png"
              alt="Estante Virtual"
              className="h-6 w-auto"
            />
          </Link>
        </div>

        <nav
          aria-label="Rodapé"
          className="flex items-center justify-center gap-5 text-[15px] tracking-wide text-neutral-700"
        >
          {LINKS.map((l, i) => (
            <span key={l.to} className="flex items-center gap-3">
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className="size-1 rounded-full bg-black"
                />
              )}

              <Link
                to={l.to}
                className="hover:text-black hover:underline underline-offset-4"
              >
                {l.texto}
              </Link>
            </span>
          ))}
        </nav>

        <div className="flex justify-end">
          <p className="whitespace-nowrap text-slate-900 text-[15px]">
            © 2026 Estante Virtual
          </p>
        </div>
      </div>
    </footer>
  );
}
