import { useId } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../../../components/Avatar';
import CoverArt from './CoverArt';
import SectionHeader from './SectionHeader';
import { ROTAS } from '../homeUtils';

export default function ListasDestaque({ listas, meuId }) {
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

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {listas.map((lista) => {
          const capas = (lista.obras ?? lista.capas ?? []).slice(0, 5);
          const total = lista.total ?? capas.length;
          const nomeAutor = lista.autor?.nome || lista.autor?.usuario || lista.autor?.handle || '';
          const rotaAutor = ROTAS.perfil(lista.autor?.id, meuId);

          return (
            <article
              key={lista.id}
              className="font-menu group flex flex-col bg-white text-left text-[#17171a]"
            >
              {/* Recorte central das capas, bem encostadas como na referência */}
              <Link to={ROTAS.lista(lista)} aria-label={lista.titulo} className="block">
                <div className="grid grid-cols-5 gap-[2px] overflow-hidden rounded-[8px] bg-neutral-100">
                  {capas.map((obra) => {
                    const normalizada = {
                      ...obra,
                      tipo: obra.tipo ?? obra.categoria,
                      capa: obra.capa ?? obra.imagem ?? null,
                    };
                    return (
                      <div
                        key={`${normalizada.tipo}:${normalizada.id}`}
                        className="relative h-[132px] w-full overflow-hidden"
                      >
                        <div className="absolute inset-x-[-32%] inset-y-[-14%] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                          <CoverArt
                            obra={normalizada}
                            compact
                            className="h-full w-full object-cover object-center"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Link>

              <Link to={ROTAS.lista(lista)} className="mt-3 block">
                <h3 className="text-left text-[24px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#17171a]">
                  {lista.titulo}
                </h3>
              </Link>

              {lista.descricao && (
                <p className="hm-clamp-2 mt-1.5 text-left text-[15px] leading-[1.35] text-[#17171a]/75">
                  {lista.descricao}
                </p>
              )}

              <div className="mt-2.5 flex items-center justify-start gap-1.5 text-[13px] text-[#17171a]/75">
                <span>por</span>
                <Link
                  to={rotaAutor}
                  className="flex min-w-0 items-center gap-1.5 text-[#17171a] hover:underline"
                >
                  <Avatar src={lista.autor?.foto} nome={nomeAutor} className="h-5 w-5 shrink-0" />
                  <span className="truncate font-semibold">{nomeAutor}</span>
                </Link>
                <span className="shrink-0">
                  · {total} {total === 1 ? 'obra' : 'obras'}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}