import Icon from './Icon';

/** Nota em estrelas (aceita meias estrelas, ex.: 4.5). */
export default function Estrelas({ nota = 0, max = 5, size = 17 }) {
  return (
    <span className="inline-flex shrink-0 gap-px" role="img" aria-label={`${nota} de ${max} estrelas`}>
      {Array.from({ length: max }, (_, i) => {
        const preenchida = Math.max(0, Math.min(1, nota - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Icon name="star" size={size} fill strokeWidth={1.5} className="absolute inset-0 text-neutral-300" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${preenchida * 100}%` }}>
              <Icon name="star" size={size} fill strokeWidth={1.5} className="text-[#F5B800]" />
            </span>
          </span>
        );
      })}
    </span>
  );
}
