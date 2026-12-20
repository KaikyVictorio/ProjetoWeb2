import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import TagTipoLista from "./TagTipoLista";

const SOBREPOSICAO = 30;
const MAX_CAPAS = 4;

export default function ListaCard({ lista }) {
  const obras = lista.obras.slice(0, MAX_CAPAS);
  const larguraCapa = `calc((100% + ${SOBREPOSICAO * (MAX_CAPAS - 1)}px) / ${MAX_CAPAS})`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[18px] bg-white text-left">
      <div className="flex items-center gap-1.5 py-0" aria-hidden="true">
      </div>

      <Link
        to={`/listas/${lista.id}`}
        aria-label={lista.titulo}
        className="block px-2.5 pb-2 pt-2"
      >
        <div className="flex">
          {obras.length === 0 ? (
            <div
              className="aspect-[2/3] shrink-0 rounded-lg border-[1.5px] border-neutral-900 bg-neutral-300 shadow-[2px_2px_0_#111]"
              style={{ width: larguraCapa }}
            />
          ) : (
            obras.map((o, i) => (
              <div
                key={o.id}
                className="relative aspect-[2/3] shrink-0 overflow-hidden rounded-lg border-[1px] border-neutral-400 bg-neutral-300 shadow-[2px_2px_0_#333]"
                style={{ width: larguraCapa, marginLeft: i === 0 ? 0 : -SOBREPOSICAO }}
              >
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
            ))
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-1 px-[18px] pb-[18px] pt-1 line-clamp-2 break-words">
        <Link to={`/listas/${lista.id}`}>
          <h3 className="font-menu text-2xl font-extrabold leading-[1.1] tracking-tight">
            <span className="line-clamp-2 break-words">
              {lista.titulo}
            </span>
          </h3>
        </Link>

        {lista.descricao && (
          <p className="font-menu text-[16px] leading-relaxed text-neutral-700 line-clamp-3 break-words">
            {lista.descricao}
          </p>
        )}

                <div className="mt-auto flex items-center gap-2.5 border-t-[1.5px] border-dashed border-[#c3c9d6] pt-3">
          <span className="grid h-[34px] w-[34px] shrink-0 place-items-center overflow-hidden rounded-full border-[1.5px] border-neutral-900 bg-[#FFC800] font-mono text-sm font-bold text-neutral-900">
            <Avatar src={lista.autor.foto} nome={lista.autor.usuario} className="h-full w-full" />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="font-mono text-[13px] uppercase tracking-wider text-slate-700">
              criada por
            </div>
            <Link
              to={`/usuarios/${lista.autor.id}`}
              className="block truncate font-mono text-[13px] font-bold text-black hover:underline"
            >
              @{lista.autor.usuario}
            </Link>
          </div>
          <TagTipoLista tipo={lista.tipo} className="ml-auto shrink-0" />
        </div>
      </div>
    </article>
  );
}