import { useId } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../../../components/Avatar';
import Avaliacao from '../../../components/Avaliacao';
import CoverArt from './CoverArt';
import SectionHeader from './SectionHeader';
import { formatarData } from '../../../utils/data';
import { ROTAS } from '../homeUtils';

export default function ReviewsSemana({ reviews = [], meuId }) {
  const titleId = useId();

  if (!reviews.length) return null;

  const destaques = reviews.slice(0, 3);

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-2 text-left [&_h2]:text-lg [&_h2]:sm:text-xl font-menu!"
    >
      <SectionHeader
        id={titleId}
        icon="message"
        titulo="Reviews da semana"
      />

      <div className="divide-y divide-[#e9e9e9] border-y border-[#e9e9e9]">
        {destaques.map((review) => {
          const rotaObra = ROTAS.obra(review.obra);
          const rotaAutor = ROTAS.perfil(review.usuario.id, meuId);
          const username = review.usuario.usuario ?? review.usuario.handle;

          return (
            <article
              key={review.id}
              className="py-3 first:pt-2 last:pb-2 text-left"
            >
              <div className="flex items-start gap-3 sm:gap-4">

                {/* CAPA DA OBRA (clicável) */}
                <Link
                  to={rotaObra}
                  className="w-[68px] shrink-0 sm:w-[82px]"
                  aria-label={`Ver ${review.obra.titulo}`}
                >
                  <div className="overflow-hidden rounded-md shadow-[0_2px_7px_rgba(0,0,0,0.13)] transition-transform duration-200 hover:-translate-y-0.5">
                    <CoverArt
                      obra={review.obra}
                      compact
                      className="w-full rounded-md"
                    />
                  </div>
                </Link>

                <div className="min-w-0 flex-1 text-left">

                  {/* TÍTULO DA OBRA (clicável) */}
                  <Link
                    to={rotaObra}
                    className="font-menu inline-block text-left text-[17px]! font-bold leading-snug text-[#17171a] transition-colors hover:text-neutral-600 sm:text-[15px]"
                  >
                    {review.obra.titulo}
                  </Link>

                  <div className="mt-1 flex items-center gap-2 text-left">
                    {review.nota > 0 && <Avaliacao valor={review.nota} tamanho={18} />}
                    {review.data && (
                      <span className="hm-mono text-[11px] text-neutral-500">
                        {formatarData(review.data)}
                      </span>
                    )}
                  </div>

                  {/* CONTEÚDO DA REVIEW (somente visual) */}
                  <p className="hm-clamp-3 mt-2 font-mono text-left text-[14px] leading-[1.65] text-[#444444] sm:text-[15px]">
                    {review.texto}
                  </p>

                  {/* USUÁRIO (apenas @username clicável) */}
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar
                      src={review.usuario.foto}
                      nome={review.usuario.nome || username}
                      className="h-6 w-6 shrink-0 border border-black/10"
                    />
                    <Link
                      to={rotaAutor}
                      className="hm-mono truncate text-[10px] font-semibold text-neutral-600 transition-opacity hover:underline sm:text-xs"
                    >
                      @{username}
                    </Link>
                  </div>

                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
