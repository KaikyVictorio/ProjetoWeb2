import { useId } from 'react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import CoverArt from './CoverArt';
import Estrelas from './Estrelas';
import Icon from './Icon';
import SectionHeader from './SectionHeader';
import { ROTAS, TIPOS } from '../homeUtils';

export default function ReviewsSemana({ reviews }) {
  const titleId = useId();
  if (!reviews?.length) return null;

  return (
    <section aria-labelledby={titleId}>
      <SectionHeader id={titleId} icon="message" titulo="Reviews da semana" href="/reviews" linkLabel="ver todas" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reviews.map((review) => {
          const tipo = TIPOS[review.obra.tipo];
          return (
            <article
              key={review.id}
              id={`review-${review.id}`}
              className="flex flex-col rounded-xl border border-[#dedede] bg-white p-4 shadow-[0_2px_0_rgba(23,23,26,0.08)]"
            >
              <header className="flex items-center justify-between gap-2">
                <Link to={ROTAS.perfil(review.usuario.handle)} className="flex min-w-0 items-center gap-2">
                  <Avatar user={review.usuario} size={32} />
                  <span className="hm-mono truncate text-[13px] font-semibold">@{review.usuario.handle}</span>
                </Link>
                <Estrelas nota={review.nota} />
              </header>

              <Link to={ROTAS.review(review)} className="mt-3 block flex-1">
                <p className="hm-clamp-4 text-[14px] leading-relaxed text-neutral-700">“{review.texto}”</p>
              </Link>

              <Link
                to={ROTAS.obra(review.obra)}
                className="mt-4 flex items-center gap-3 rounded-lg border border-dashed border-black/20 bg-[#fafaf8] p-2 transition hover:bg-[#f4f4f0]"
              >
                <div className="w-10 shrink-0">
                  <CoverArt obra={review.obra} compact className="rounded-md border border-black/10" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold">{review.obra.titulo}</p>
                  <p className="mt-0.5 flex items-center gap-1.5">
                    <span
                      className="hm-mono rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide"
                      style={{ background: tipo?.chip }}
                    >
                      {tipo?.singular ?? review.obra.tipo}
                    </span>
                    {review.obra.ano && <span className="hm-mono text-[11px] text-neutral-500">{review.obra.ano}</span>}
                  </p>
                </div>
                <span className="hm-mono ml-auto inline-flex shrink-0 items-center gap-1 text-xs text-neutral-500">
                  <Icon name="heart" size={13} />
                  {review.curtidas}
                </span>
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}
