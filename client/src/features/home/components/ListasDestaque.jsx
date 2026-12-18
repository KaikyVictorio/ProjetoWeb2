
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import Avatar from './Avatar';
import CoverArt from './CoverArt';
import SectionHeader from './SectionHeader';
import { ROTAS } from '../homeUtils';

const TONS = ['#a496d9', '#fee497', '#97d1ce'];

export default function ListasDestaque({ listas }) {
  const titleId = useId();

  if (!listas?.length) return null;

  return (
    <section aria-labelledby={titleId}>
      <SectionHeader
        id={titleId}
        icon="list"
        titulo="Listas em destaque"
        href={ROTAS.listas}
        linkLabel="ver todas"
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {listas.map((lista, i) => (
          <Link
            key={lista.id}
            to={ROTAS.lista(lista)}
            className="group flex flex-col rounded-2xl border border-[#17171a]/15 p-4 shadow-[0_3px_0_rgba(23,23,26,0.12)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_rgba(23,23,26,0.14)]"
            style={{
              background: `linear-gradient(180deg, ${TONS[i % TONS.length]} 0%, #ffffff 150px)`,
            }}
          >
            <div className="flex h-[128px] items-end overflow-hidden pl-1">
              {lista.capas?.slice(0, 5).map((obra, j) => (
                <div
                  key={`${obra.tipo}:${obra.id}`}
                  className="-ml-7 w-[80px] shrink-0 rounded-lg border-2 border-white shadow-[0_8px_14px_-6px_rgba(0,0,0,0.45)] transition-transform duration-200 first:ml-0 group-hover:-translate-y-1"
                  style={{
                    zIndex: 10 - j,
                    transitionDelay: `${j * 25}ms`,
                  }}
                >
                  <CoverArt
                    obra={obra}
                    compact
                    className="rounded-md"
                  />
                </div>
              ))}
            </div>

            <h3 className="hm-serif mt-4 text-[19px] font-bold leading-snug">
              {lista.titulo}
            </h3>

            {lista.descricao && (
              <p className="hm-clamp-2 mt-1 text-[13px] leading-relaxed text-neutral-600">
                {lista.descricao}
              </p>
            )}

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-black/15 pt-3">
              <span className="flex min-w-0 items-center gap-2">
                <Avatar user={lista.autor} size={22} />

                <span className="hm-mono truncate text-xs text-neutral-700">
                  @{lista.autor?.handle}
                </span>
              </span>

              <span className="hm-mono flex shrink-0 items-center gap-3 text-xs text-neutral-600">
                <span>{lista.total} obras</span>

                <span className="inline-flex items-center gap-1">
                  <Heart
                    size={13}
                    fill="currentColor"
                    strokeWidth={1.8}
                    className="text-[#E5484D]"
                  />
                  {lista.curtidas}
                </span>
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
