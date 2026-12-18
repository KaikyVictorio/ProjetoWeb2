import { Link } from "react-router-dom";

import {
  Zap,
  ChartNoAxesColumn,
  ArrowRight,
  Star,
  BookOpen,
  Gamepad2,
  Tv,
} from "lucide-react";

import Avatar from "../../../components/Avatar";
import CoverArt from "./CoverArt";

import { tempoRelativo } from "../homeUtils";
import { useAuth } from "../../../context/AuthContext";
import { useApi } from "../../../hooks/useApi";
import { api } from "../../../api";

const PAINEL = "rounded-2xl border border-[#e3e3e3] bg-white";

const ROTAS = {
  login: "/login",
  obra: (o) => `/obras/${o.id}`,
  lista: (l) => `/listas/${l.id}`,
  perfil: (u, meuId) => (u.id === meuId ? "/perfil" : `/usuarios/${u.id}`),
};

const TIPOS = {
  livro: { label: "Livro", icon: BookOpen },
  serie: { label: "Série", icon: Tv },
  jogo: { label: "Jogo", icon: Gamepad2 },
};

const CORES_PADRAO = ["#F8C93E", "#7DB7F0", "#E58B8B", "#9AD3A0"];

function Estrelas({ nota = 0 }) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`Avaliação: ${nota} de 5 estrelas`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={15}
          strokeWidth={1.8}
          className={
            i < Math.round(nota)
              ? "fill-[#F5C542] text-[#E2AA16]"
              : "text-neutral-300"
          }
        />
      ))}
    </div>
  );
}

function IconeTipo({ tipo }) {
  const config = TIPOS[tipo?.toLowerCase()];
  if (!config) return null;
  const Icone = config.icon;
  return (
    <Icone
      size={14}
      strokeWidth={1.8}
      className="inline-block ml-1.5 text-neutral-500 align-middle"
      aria-label={config.label}
    />
  );
}

function Capa({ obra }) {
  const url = obra.capa || obra.capaUrl || obra.imagem;
  const classe =
    "h-[76px] w-full rounded-md border border-black/10 object-cover";

  if (!url) return <CoverArt obra={obra} compact className={classe} />;

  return (
    <img
      src={url}
      alt={obra.titulo}
      loading="lazy"
      className={classe}
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
    />
  );
}

function DescricaoAtividade({ atividade }) {
  const { tipo, obra, lista } = atividade;

  switch (tipo) {
    case "avaliacao":
      return (
        <>
          <p className="font-menu text-[15px] leading-snug text-neutral-600">
            avaliou{" "}
            {obra ? (
              <Link
                to={ROTAS.obra(obra)}
                className="font-bold text-black hover:underline"
              >
                {obra.titulo}
              </Link>
            ) : null}
          </p>
          <Estrelas nota={atividade.nota} />
        </>
      );

    case "lista":
      return (
        <>
          <p className="font-menu text-[15px] leading-snug text-neutral-600">
            criou uma lista
          </p>
          {lista && (
            <Link
              to={ROTAS.lista(lista)}
              className="font-menu text-[15px] font-bold text-black hover:underline"
            >
              {lista.titulo}
            </Link>
          )}
        </>
      );

    case "finalizou":
      return (
        <p className="font-menu text-[15px] leading-snug text-neutral-600">
          finalizou{" "}
          {obra && (
            <Link
              to={ROTAS.obra(obra)}
              className="font-bold text-black hover:underline"
            >
              {obra.titulo}
            </Link>
          )}
          <IconeTipo tipo={obra?.tipo} />
        </p>
      );

    case "rotacao":
      return (
        <p className="font-menu text-[15px] leading-snug text-neutral-600">
          começou a acompanhar{" "}
          {obra && (
            <Link
              to={ROTAS.obra(obra)}
              className="font-bold text-black hover:underline"
            >
              {obra.titulo}
            </Link>
          )}
          <IconeTipo tipo={obra?.tipo} />
        </p>
      );

    default:
      return null;
  }
}

function AtividadeAmigo({ atividade, meuId }) {
  const { usuario, obra } = atividade;
  if (!usuario) return null;

  const rotaPerfil = ROTAS.perfil(usuario, meuId);

  return (
    <li className="py-2.5 first:pt-1 last:pb-1">
      <div className="flex items-center gap-2">
        <Link
          to={rotaPerfil}
          className="mt-1 w-12 shrink-0"
          aria-label={`Ver perfil de ${usuario.nome}`}
        >
          <Avatar
            user={usuario}
            src={usuario.foto}
            alt={usuario.nome}
            size={48}
          />
        </Link>

        {obra && (
          <Link
            to={ROTAS.obra(obra)}
            className="w-[53px] shrink-0"
            aria-label={`Ver ${obra.titulo}`}
          >
            <Capa obra={obra} />
          </Link>
        )}

        <div className="min-w-0 flex-1 space-y-1.5 text-left">
          <p className="font-menu text-[15px] leading-snug text-neutral-800">
            <Link
              to={rotaPerfil}
              className="font-bold text-black hover:underline"
            >
              {usuario.nome}
            </Link>
          </p>

          <div className="space-y-1.5">
            <DescricaoAtividade atividade={atividade} />
          </div>

          <p className="font-menu pt-0.5 text-xs text-neutral-500">
            {tempoRelativo(atividade.em)}
          </p>
        </div>
      </div>
    </li>
  );
}

function AtividadeAmigos({ atividades = [], meuId }) {
  const limite = 30 * 24 * 60 * 60 * 1000;
  const agora = Date.now();

  const recentes = atividades
    .filter((a) => {
      const data = new Date(a.em).getTime();
      return (
        Number.isFinite(data) && agora - data >= 0 && agora - data <= limite
      );
    })
    .sort((a, b) => new Date(b.em).getTime() - new Date(a.em).getTime())
    .slice(0, 10);

  return (
    <section className={PAINEL}>
      <header className="flex items-center gap-2 border-b border-[#ececec] px-4 py-3">
        <Zap size={17} strokeWidth={2} />
        <h3 className="font-menu text-base font-bold uppercase tracking-wide text-black">
          Atividade de amigos
        </h3>
      </header>

      {recentes.length === 0 ? (
        <div className="px-4 py-6 text-left">
          <p className="font-menu text-sm font-semibold text-neutral-800">
            Poxa, parece que seus amigos ainda não logaram nada esse mês.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#f0f0f0] px-4 py-3">
          {recentes.map((atividade) => (
            <AtividadeAmigo
              key={atividade.id}
              atividade={atividade}
              meuId={meuId}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function Estatisticas({ estatisticas }) {
  const dados = (
    Array.isArray(estatisticas)
      ? estatisticas
      : Array.isArray(estatisticas?.categorias)
        ? estatisticas.categorias
        : []
  ).map((e, i) => ({ ...e, cor: e.cor || CORES_PADRAO[i % CORES_PADRAO.length] }));

  const totalAno = dados.reduce((soma, e) => soma + (Number(e.ano) || 0), 0);

  return (
    <section className={PAINEL}>
      <header className="flex items-center gap-2 border-b border-[#ececec] px-4 py-3">
        <ChartNoAxesColumn size={17} strokeWidth={2} />
        <h3 className="font-menu text-base font-bold uppercase tracking-wide text-black">
          Estatísticas
        </h3>
      </header>

      <div className="p-4">
        <div className="grid grid-cols-3 gap-2">
          {dados.map((e) => (
            <div
              key={e.nome}
              className="rounded border border-neutral-800 bg-white px-2 py-2 text-left text-black shadow-[2px_2px_0_0_#000]"
              style={{ borderTopWidth: 7, borderTopColor: e.cor }}
            >
              <p className="font-menu text-2xl font-extrabold leading-none">
                {e.total ?? 0}
              </p>
              <p className="mt-1 font-menu text-xs text-neutral-700">
                {e.nome}
              </p>
            </div>
          ))}
        </div>

        <div className="my-4 border-t-2 border-dashed border-neutral-400" />

        <p className="flex items-baseline gap-2 text-left">
          <span className="font-menu text-4xl font-extrabold leading-none text-black">
            {totalAno}
          </span>
          <span className="font-menu text-sm text-neutral-700">
            logs este ano
          </span>
        </p>

        <div className="mt-4 flex h-5 overflow-hidden border-2 border-neutral-800">
          {dados.map((e) => (
            <div
              key={e.nome}
              title={`${e.ano ?? 0} ${e.nome}`}
              style={{ flex: `${Number(e.ano) || 0} 0 0`, background: e.cor }}
            />
          ))}
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 font-menu text-xs text-neutral-700">
          {dados.map((e) => (
            <li key={e.nome} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 border border-black"
                style={{ background: e.cor }}
              />
              {e.ano ?? 0} {e.nome}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* Busca as estatísticas do mesmo jeito que o Perfil.jsx: GET /usuarios/:id */
function EstatisticasDoUsuario({ usuarioId }) {
  const { dados } = useApi(
    () => api.get(`/usuarios/${usuarioId}`),
    [usuarioId]
  );

  const stats =
    dados?.estatisticas ?? dados?.stats ?? dados?.usuario?.estatisticas ?? [];

  return <Estatisticas estatisticas={stats} />;
}

function ConvitePerfil() {
  return (
    <section className={`${PAINEL} p-5 text-left`}>
      <p className="font-menu text-lg font-bold text-black">
        Faça parte da comunidade
      </p>
      <p className="mt-1 font-menu text-sm leading-relaxed text-neutral-600">
        Entre para registrar logs, montar sua wishlist e escrever reviews.
      </p>
      <Link
        to={ROTAS.login}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#17171a] bg-[#F8C93E] px-4 py-2 font-menu text-sm font-semibold text-black shadow-[0_2px_0_#17171a]"
      >
        Entrar <ArrowRight size={15} />
      </Link>
    </section>
  );
}

export default function SidebarDireita({ atividadesAmigos = [] }) {
  const { usuario: me } = useAuth();

  if (!me) return <ConvitePerfil />;

  return (
    <div className="space-y-4">
      <AtividadeAmigos atividades={atividadesAmigos} meuId={me.id} />
      <EstatisticasDoUsuario usuarioId={me.id} />
    </div>
  );
}