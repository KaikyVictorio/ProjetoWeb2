import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import CoverArt from './CoverArt';
import Icon from './Icon';
import { ROTAS, TIPOS, textoAtividade, tempoRelativo } from '../homeUtils';

const PAINEL = 'rounded-2xl border border-[#e3e3e3] bg-white';

function PerfilPrevia({ me }) {
  return (
    <section className={`${PAINEL} p-4`}>
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <Avatar user={me} size={56} />
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" title="online" />
        </div>

        <div className="min-w-0 flex-1">
          <Link
            to={ROTAS.perfil()}
            className="hm-mono block truncate text-[13px] font-bold uppercase tracking-wide hover:underline"
          >
            @{me.handle}
          </Link>

          <div className="relative mt-1.5 rounded-lg border border-[#e6e6e6] bg-[#fafafa] py-2 pl-2.5 pr-7">
            <p className="hm-mono hm-clamp-3 text-[11px] italic leading-snug text-neutral-500">
              {me.bio || 'Escreva algo sobre você no seu perfil.'}
            </p>
            <Link
              to={ROTAS.editarPerfil}
              aria-label="Editar bio"
              className="absolute bottom-1.5 right-1.5 text-neutral-500 transition hover:text-black"
            >
              <Icon name="pencil" size={12} />
            </Link>
          </div>
        </div>
      </div>

      <dl className="hm-mono mt-4 grid grid-cols-2 divide-x divide-neutral-200">
        <div className="pr-3">
          <dd className="text-base font-bold leading-none">{me.seguidores}</dd>
          <dt className="mt-1 text-[11px] text-neutral-500">seguidores</dt>
        </div>
        <div className="pl-4">
          <dd className="text-base font-bold leading-none">{me.seguindo}</dd>
          <dt className="mt-1 text-[11px] text-neutral-500">seguindo</dt>
        </div>
      </dl>

      <Link
        to={ROTAS.editarPerfil}
        className="hm-mono mt-4 flex items-center justify-between rounded-lg border border-neutral-300 border-t-2 border-t-[#F8C93E] px-3 py-2 text-xs transition hover:bg-neutral-50"
      >
        editar perfil <Icon name="arrow-up-right" size={14} />
      </Link>
    </section>
  );
}

function MinhaAtividade({ atividades = [] }) {
  return (
    <section className={PAINEL}>
      <header className="flex items-center gap-2 border-b border-[#ececec] px-4 py-3">
        <Icon name="zap" size={16} />
        <h2 className="hm-mono text-[13px] font-bold uppercase tracking-wide">Minha atividade</h2>
      </header>

      {atividades.length === 0 ? (
        <p className="hm-mono px-4 py-5 text-xs text-neutral-500">
          Nada por aqui ainda. Registre um log para começar!
        </p>
      ) : (
        <ul className="divide-y divide-[#f0f0f0] px-4">
          {atividades.map((a) => (
            <li key={a.id}>
              <Link to={ROTAS.obra(a.obra)} className="flex items-center gap-3 py-3">
                <div className="w-10 shrink-0">
                  <CoverArt obra={a.obra} compact className="rounded-md border border-black/10" />
                </div>
                <div className="hm-mono min-w-0">
                  <p className="text-[11px] leading-snug text-neutral-500">{textoAtividade(a)}</p>
                  <p className="truncate text-[12px] font-semibold">{a.obra.titulo}</p>
                  <p className="text-[10px] text-neutral-400">{tempoRelativo(a.em)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const TILES = [
  { chave: 'livros', rotulo: 'livros', tipo: 'livro' },
  { chave: 'series', rotulo: 'séries', tipo: 'serie' },
  { chave: 'jogos', rotulo: 'jogos', tipo: 'jogo' },
];

function Estatisticas({ stats = {} }) {
  return (
    <section className={PAINEL}>
      <header className="flex items-center gap-2 border-b border-[#ececec] px-4 py-3">
        <Icon name="chart" size={16} />
        <h2 className="hm-mono text-[13px] font-bold uppercase tracking-wide">Estatísticas</h2>
      </header>

      <div className="grid grid-cols-3 gap-2.5 p-4">
        {TILES.map(({ chave, rotulo, tipo }) => (
          <div
            key={chave}
            className="rounded-lg border border-[#e3e3e3] border-t-4 bg-white px-1 py-2.5 text-center"
            style={{ borderTopColor: TIPOS[tipo].cor }}
          >
            <p className="hm-mono text-xl font-bold leading-none">{stats[chave] ?? 0}</p>
            <p className="hm-mono mt-1 text-[10px] text-neutral-500">{rotulo}</p>
            <Icon name={TIPOS[tipo].icon} size={15} className="mx-auto mt-2 text-neutral-500" />
          </div>
        ))}
      </div>

      <div className="flex items-end justify-between px-4 pb-4">
        <p className="hm-hand -rotate-3 text-[17px] leading-tight text-neutral-500">
          mais do que consumo,
          <br />é sobre presença.
        </p>
        <Icon name="crown" size={22} className="mb-1 text-[#F5B800]" />
      </div>
    </section>
  );
}

function ConvitePerfil() {
  return (
    <section className={`${PAINEL} p-5 text-center`}>
      <p className="hm-serif text-lg font-bold">Faça parte da comunidade</p>
      <p className="mt-1 text-[13px] text-neutral-600">Entre para registrar logs, montar sua wishlist e escrever reviews.</p>
      <Link
        to={ROTAS.login}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#17171a] bg-[#F8C93E] px-4 py-2 text-sm font-semibold shadow-[0_2px_0_#17171a]"
      >
        Entrar <Icon name="arrow-right" size={15} />
      </Link>
    </section>
  );
}

/** Barra lateral direita: prévia do perfil, minha atividade e estatísticas. */
export default function SidebarDireita({ me }) {
  if (!me) return <ConvitePerfil />;
  return (
    <>
      <PerfilPrevia me={me} />
      <MinhaAtividade atividades={me.atividades} />
      <Estatisticas stats={me.stats} />
    </>
  );
}
