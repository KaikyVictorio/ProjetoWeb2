import { Link } from 'react-router-dom';
import CoverArt from './CoverArt';
import Icon from './Icon';
import { ROTAS, TIPOS } from '../homeUtils';

export default function ObraCard({
  obra,
  naWishlist = false,
  onToggleWishlist,
  onAbrirObra,
  importando = false,
}) {
  const temIdLocal = Boolean(obra.localId);
  const href = ROTAS.obra(obra);
  const subtitulo = (
    <>
      <h3 className="hm-mono truncate text-[15px] font-bold text-[#17171a]" title={obra.titulo}>
        {importando ? 'Importando...' : obra.titulo}
      </h3>
      <p className="hm-mono text-[13px] text-neutral-700">
        {TIPOS[obra.tipo]?.singular ?? obra.tipo}
        {obra.ano ? ` • ${obra.ano}` : ''}
      </p>
    </>
  );

  return (
    <article className="hm-card w-[148px] shrink-0 snap-start sm:w-[164px]">
      <div className="relative">
        {temIdLocal ? (
          <Link to={href} className="block" aria-label={obra.titulo}>
            <CoverArt obra={obra} className="hm-poster border border-black/10 shadow-[0_6px_14px_-8px_rgba(0,0,0,0.5)]" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={importando}
            onClick={() => onAbrirObra?.(obra)}
            aria-label={obra.titulo}
            className="block w-full text-left disabled:opacity-60"
          >
            <CoverArt obra={obra} className="hm-poster border border-black/10 shadow-[0_6px_14px_-8px_rgba(0,0,0,0.5)]" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist?.(obra)}
          aria-pressed={naWishlist}
          aria-label={naWishlist ? `Remover ${obra.titulo} da wishlist` : `Adicionar ${obra.titulo} à wishlist`}
          className={`absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-md border border-black/10 bg-white/85 backdrop-blur transition hover:bg-white ${
            naWishlist ? 'text-[#D99A00]' : 'text-[#17171a]'
          }`}
        >
          <Icon name="bookmark" size={15} fill={naWishlist} />
        </button>

        {obra.nota != null && (
          <span className="hm-mono pointer-events-none absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">
            <Icon name="star" size={11} fill strokeWidth={1.5} className="text-[#F8C93E]" />
            {Number(obra.nota).toFixed(1)}
          </span>
        )}
      </div>

      {temIdLocal ? (
        <Link to={href} className="mt-2 block">
          {subtitulo}
        </Link>
      ) : (
        <button
          type="button"
          disabled={importando}
          onClick={() => onAbrirObra?.(obra)}
          className="mt-2 block w-full text-left disabled:opacity-60"
        >
          {subtitulo}
        </button>
      )}
    </article>
  );
}
