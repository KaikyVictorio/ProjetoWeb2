import { useState } from 'react';
import Icon from './Icon';
import { TIPOS, gradienteDaCapa } from '../homeUtils';

export default function CoverArt({ obra, className = '', compact = false }) {
  const [falhou, setFalhou] = useState(false);
  const mostrarImagem = obra.capa && !falhou;

  return (
    <div className={`relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-200 ${className}`}>
      {mostrarImagem ? (
        <img
          src={obra.capa}
          alt={`Capa de ${obra.titulo}`}
          loading="lazy"
          draggable={false}
          onError={() => setFalhou(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 text-center text-white"
          style={{ background: gradienteDaCapa(obra.titulo) }}
        >
          {!compact && <Icon name={TIPOS[obra.tipo]?.icon ?? 'book'} size={18} className="opacity-70" />}
          <span className={`hm-serif font-bold leading-tight ${compact ? 'text-[9px]' : 'text-[14px]'}`}>
            {obra.titulo}
          </span>
        </div>
      )}
    </div>
  );
}
