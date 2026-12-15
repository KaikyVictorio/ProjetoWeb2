import { useState } from 'react';
import { matiz } from '../homeUtils';

/** Foto do usuário, ou a inicial do @handle em um círculo colorido quando não há foto. */
export default function Avatar({ user, size = 32, className = '' }) {
  const [falhou, setFalhou] = useState(false);
  const handle = user?.handle ?? '?';
  const h = matiz(handle);

  if (user?.avatar && !falhou) {
    return (
      <img
        src={user.avatar}
        alt={`Foto de @${handle}`}
        width={size}
        height={size}
        onError={() => setFalhou(true)}
        className={`shrink-0 rounded-full border border-black/10 object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`hm-mono grid shrink-0 place-items-center rounded-full border border-black/10 font-bold uppercase text-[#17171a] ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        background: `hsl(${h} 70% 82%)`,
      }}
    >
      {handle.charAt(0)}
    </span>
  );
}
