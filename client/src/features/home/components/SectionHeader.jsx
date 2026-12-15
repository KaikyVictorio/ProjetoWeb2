import { Link } from 'react-router-dom';
import Icon from './Icon';

export default function SectionHeader({ icon, titulo, href, linkLabel = 'ver todos', id }) {
  return (
    <header className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <Icon name={icon} size={20} />
        <h2 id={id} className="hm-mono relative text-[15px] font-bold uppercase tracking-wide">
          {titulo}
          <span aria-hidden="true" className="absolute -bottom-1.5 left-0 h-[3px] w-full rounded-full bg-[#F8C93E]" />
        </h2>
      </div>
      {href && (
        <Link
          to={href}
          className="hm-mono inline-flex items-center gap-1 text-xs text-neutral-600 transition hover:text-black"
        >
          {linkLabel} <Icon name="arrow-right" size={13} />
        </Link>
      )}
    </header>
  );
}
