import { Link } from 'react-router-dom';
import CoverArt from './CoverArt';
import Icon from './Icon';
import { ROTAS } from '../homeUtils';

const LEQUE = [
  { left: '2%', top: 74, width: 128, rot: '-7deg', z: 1 },
  { left: '20%', top: 40, width: 152, rot: '-2deg', z: 3 },
  { left: '44%', top: 62, width: 128, rot: '6deg', z: 2 },
  { left: '60%', top: 54, width: 142, rot: '11deg', z: 4 },
];

/** Widget grande do topo: destaque da semana + capas em leque + botão "Novo log". */
export default function Hero({ hero, onNovoLog }) {
  if (!hero) return null;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#d9d9d9] bg-white shadow-[0_2px_0_rgba(0,0,0,0.05),0_18px_30px_-22px_rgba(0,0,0,0.35)]">
      <button
        type="button"
        onClick={onNovoLog}
        className="hm-mono absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-lg bg-[#2a3345] px-3 py-1.5 text-xs text-white shadow-md transition hover:bg-[#1f2736]"
      >
        <Icon name="plus" size={13} />
        Novo log
      </button>

      <div className="grid min-h-[270px] md:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col justify-center p-6 pt-16 sm:px-9 md:p-9">
          <p className="text-[13px] tracking-wide">
            <b className="font-semibold uppercase">{hero.eyebrow}</b>
            <span className="mx-1.5 text-neutral-400">•</span>
            <span className="text-neutral-700">{hero.subtitulo}</span>
          </p>

          <h1 className="hm-serif mt-3 max-w-[15em] text-[32px] font-bold leading-[1.1] sm:text-[38px]">
            {hero.titulo}
          </h1>

          <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-neutral-700">{hero.descricao}</p>

          {hero.cta && (
            <Link
              to={hero.cta.to}
              className="mt-5 inline-flex w-fit items-center gap-2 rounded-lg border border-[#17171a] bg-[#F8C93E] px-4 py-2 text-sm font-semibold shadow-[0_2px_0_#17171a] transition hover:translate-y-px hover:shadow-[0_1px_0_#17171a]"
            >
              {hero.cta.label} <Icon name="arrow-right" size={15} />
            </Link>
          )}
        </div>

        <div className="relative hidden min-h-[270px] md:block" aria-hidden={false}>
          {hero.capas?.slice(0, LEQUE.length).map((obra, i) => {
            const p = LEQUE[i];
            return (
              <Link
                key={`${obra.tipo}:${obra.id}`}
                to={ROTAS.obra(obra)}
                aria-label={obra.titulo}
                className="hm-fan absolute block rounded-md shadow-[0_18px_28px_-12px_rgba(0,0,0,0.55)]"
                style={{ left: p.left, top: p.top, width: p.width, zIndex: p.z, '--r': p.rot }}
              >
                <CoverArt obra={obra} className="rounded-md border border-black/10" />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
