import { Link } from "react-router-dom";
import {
  Zap,
  ArrowRight,
  BookOpen,
  Gamepad2,
  Tv,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";

import Avatar from "../../../components/Avatar";
import Avaliacao from "../../../components/Avaliacao";
import Card from "../../../components/Card";
import Estatisticas from "../../../components/Estatisticas";
import { Carregando, MensagemErro } from "../../../components/Estado";
import CoverArt from "./CoverArt";
import { ROTAS, tempoRelativo } from "../homeUtils";
import { useAuth } from "../../../context/AuthContext";

const PAINEL = "rounded-2xl border border-[#e3e3e3] bg-white";

const TIPOS = {
  livro: { label: "Livro", icon: BookOpen },
  serie: { label: "Série", icon: Tv },
  jogo: { label: "Jogo", icon: Gamepad2 },
};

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
          <Avaliacao valor={atividade.nota ?? 0} tamanho={15} />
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
          começou {" "}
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

  const rotaPerfil = ROTAS.perfil(usuario.id, meuId);
  const nome = usuario.nome || usuario.usuario;

  return (
    <li className="py-2.5 first:pt-1 last:pb-1">
      <div className="flex items-center gap-2">
        <Link
          to={rotaPerfil}
          className="mt-1 w-12 shrink-0"
          aria-label={`Ver perfil de ${nome}`}
        >
          <Avatar
            src={usuario.foto}
            nome={nome}
            className="h-12 w-12 border border-black/10"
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
              {nome}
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

function AtividadeAmigos({ atividades = [], carregando, erro, onRecarregar, meuId }) {
  const visiveis = atividades.slice(0, 7);

  return (
    <section className={PAINEL}>
      <header className="flex items-center gap-2 border-b border-[#ececec] px-4 py-3">
        <Zap size={17} strokeWidth={2} />
        <h3 className="font-menu text-base font-bold uppercase tracking-wide text-black">
          Atividade de amigos
        </h3>
      </header>

      {erro ? (
        <div className="px-4">
          <MensagemErro erro={erro} onTentarDeNovo={onRecarregar} />
        </div>
      ) : carregando && visiveis.length === 0 ? (
        <div className="px-4">
          <Carregando />
        </div>
      ) : visiveis.length === 0 ? (
        <div className="px-4 py-6 text-left">
          <p className="font-menu text-sm font-semibold text-neutral-800">
            Poxa, parece que nenhum dos seus amigos logou recentemente. :(
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#f0f0f0] px-4 py-3">
          {visiveis.map((atividade) => (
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

export default function SidebarDireita({
  estatisticas,
  carregandoResumo,
  erroResumo,
  onRecarregarResumo,
  atividadesAmigos = [],
  carregandoAmigos,
  erroAmigos,
  onRecarregarAmigos,
}) {
  const { usuario: me } = useAuth();

  if (!me) {
    return (
      <div className="sticky top-6 self-start">
        <ConvitePerfil />
      </div>
    );
  }

  const temStats = Array.isArray(estatisticas) && estatisticas.length > 0;

  return (
    <div className="sticky top-6 space-y-4 self-start">
      {(carregandoResumo || erroResumo || temStats) && (
        <Card
          titulo={
            <span className="flex items-center gap-2">
              <ChartNoAxesColumnIncreasing size={19} strokeWidth={1.8} />
              Estatísticas
            </span>
          }
        >
          {erroResumo && (
            <MensagemErro erro={erroResumo} onTentarDeNovo={onRecarregarResumo} />
          )}
          {carregandoResumo && !temStats && !erroResumo && <Carregando />}
          {temStats && <Estatisticas estatisticas={estatisticas} />}
        </Card>
      )}

      <AtividadeAmigos
        atividades={atividadesAmigos}
        carregando={carregandoAmigos}
        erro={erroAmigos}
        onRecarregar={onRecarregarAmigos}
        meuId={me.id}
      />
    </div>
  );
}
