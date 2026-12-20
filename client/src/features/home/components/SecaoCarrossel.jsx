import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Icon from './Icon';
import ObraCard from './ObraCard';
import SectionHeader from './SectionHeader';
import { chaveObra } from '../homeUtils';

export default function SecaoCarrossel({
  titulo,
  icon,
  obras,
  verTodos,
  wishlist,
  onToggleWishlist,
  onAbrirObra,
  importandoId,
}) {
  const titleId = useId();
  const trilho = useRef(null);
  const [borda, setBorda] = useState({ inicio: true, fim: false });

  const atualizar = useCallback(() => {
    const el = trilho.current;
    if (!el) return;
    setBorda({
      inicio: el.scrollLeft <= 4,
      fim: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = trilho.current;
    if (!el) return undefined;
    atualizar();
    const ro = new ResizeObserver(atualizar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [atualizar, obras]);

  const rolar = (direcao) => {
    const el = trilho.current;
    el?.scrollBy({ left: direcao * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (!obras?.length) return null;

  return (
    <section aria-labelledby={titleId} className="rounded-2xl border border-[#e6e6e6] bg-[#fdfdfc] p-4 sm:p-5">
      <SectionHeader id={titleId} icon={icon} titulo={titulo} href={verTodos} />

      <div className="relative">
        {!borda.inicio && (
          <button
            type="button"
            onClick={() => rolar(-1)}
            aria-label="Ver anteriores"
            className="absolute -left-3 top-[38%] z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-neutral-300 bg-white shadow-md transition hover:bg-neutral-50"
          >
            <Icon name="chevron-left" size={18} />
          </button>
        )}

        <div
          ref={trilho}
          onScroll={atualizar}
          className="hm-scroll flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1"
        >
          {obras.map((obra) => (
            <ObraCard
              key={chaveObra(obra)}
              obra={obra}
              naWishlist={wishlist?.has(chaveObra(obra))}
              onToggleWishlist={onToggleWishlist}
              onAbrirObra={onAbrirObra}
              importando={importandoId === chaveObra(obra)}
            />
          ))}
        </div>

        {!borda.fim && (
          <button
            type="button"
            onClick={() => rolar(1)}
            aria-label="Ver próximos"
            className="absolute -right-3 top-[38%] z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-neutral-300 bg-white shadow-md transition hover:bg-neutral-50"
          >
            <Icon name="chevron-right" size={18} />
          </button>
        )}
      </div>
    </section>
  );
}
