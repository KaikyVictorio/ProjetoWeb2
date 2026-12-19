
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import Avatar from './Avatar';
import CoverArt from './CoverArt';
import Estrelas from './Estrelas';
import SectionHeader from './SectionHeader';
import { ROTAS } from '../homeUtils';

export default function ReviewsSemana({ reviews = [] }) {
  const titleId = useId();

  if (!reviews.length) return null;

  const destaques = reviews.slice(0, 4);

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-2 text-left [&_h2]:text-lg [&_h2]:sm:text-xl"
    >
      <SectionHeader
        id={titleId}
        icon="message"
        titulo="Reviews da semana"
      />

      <div className="divide-y divide-[#e9e9e9] border-y border-[#e9e9e9]">
        {destaques.map((review) => (
          <article
            key={review.id}
            id={`review-${review.id}`}
            className="group py-3 first:pt-2 last:pb-2 text-left"
          >
            <div className="flex items-start gap-3 sm:gap-4">

              {/* CAPA DA OBRA */}
              <Link
                to={ROTAS.obra(review.obra)}
                className="w-[68px] shrink-0 sm:w-[82px]"
                aria-label={`Ver ${review.obra.titulo}`}
              >
                <div className="overflow-hidden rounded-md shadow-[0_2px_7px_rgba(0,0,0,0.13)] transition-transform duration-200 group-hover:-translate-y-0.5">
                  <CoverArt
                    obra={review.obra}
                    compact
                    className="w-full rounded-md"
                  />
                </div>
              </Link>

              <div className="min-w-0 flex-1 text-left">

                <Link
                  to={ROTAS.obra(review.obra)}
                  className="hm-serif block text-left text-[14px] font-bold leading-snug text-[#17171a] transition-colors hover:text-neutral-600 sm:text-[15px]"
                >
                  {review.obra.titulo}
                </Link>

                <div className="mt-1 flex justify-start text-left [&_*]:text-left">
                  <Estrelas nota={review.nota} />
                </div>

                <Link
                  to={ROTAS.review(review)}
                  className="mt-2 block text-left"
                >
                  <p className="hm-clamp-3 text-left text-[13px] leading-[1.6] text-[#343434] sm:text-[14px]">
                    {review.texto}
                  </p>
                </Link>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">

                  <Link
                    to={ROTAS.perfil(review.usuario.handle)}
                    className="flex min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-70"
                  >
                    <Avatar
                      user={review.usuario}
                      size={24}
                    />

                    <span className="hm-mono truncate text-[10px] font-semibold text-neutral-600 sm:text-xs">
                      @{review.usuario.handle}
                    </span>
                  </Link>

                  <span
                    className="hm-mono inline-flex shrink-0 items-center gap-1.5 text-xs text-neutral-500"
                    aria-label={`${review.curtidas} curtidas`}
                  >
                    <Heart
                      size={13}
                      strokeWidth={1.8}
                    />
                    {review.curtidas}
                  </span>

                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
