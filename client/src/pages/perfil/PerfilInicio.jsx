
import { useOutletContext } from "react-router-dom";
import {
  Orbit,
  ChartNoAxesColumnIncreasing,
  History,
} from "lucide-react";

import Card from "../../components/Card";
import RotacaoAtual from "../../components/RotacaoAtual";
import Estatisticas from "../../components/Estatisticas";
import AtividadeRecente from "../../components/AtividadeRecente";
import { Carregando, MensagemErro } from "../../components/Estado";
import { api } from "../../api";
import { useLogs } from "../../context/LogsContext";
import { useApi } from "../../hooks/useApi";

export default function PerfilInicio() {
  const { usuarioId, base, ehMeu } = useOutletContext();
  const { versao } = useLogs();

  const { dados, carregando, erro, recarregar } = useApi(
    () => api.get(`/usuarios/${usuarioId}/resumo`),
    [usuarioId, versao]
  );

  if (erro) return <Card><MensagemErro erro={erro} onTentarDeNovo={recarregar} /></Card>;
  if (!dados) return carregando ? <Card><Carregando /></Card> : null;

  return (
    <>
      <Card
        titulo={
          <span className="flex items-center gap-2">
            <Orbit size={19} strokeWidth={1.8} />
            Rotação atual
          </span>
        }
      >
        <RotacaoAtual
          rotacao={dados.rotacao}
          fila={dados.fila}
          base={base}
          editavel={ehMeu}
          onMudou={recarregar}
        />
      </Card>

      <div className="relative w-full rounded-2xl border border-slate-400 bg-[radial-gradient(ellipse_at_center,#f0f0f0_35%,#fff_100%)] px-4 py-2 shadow-sm text-left
      before:content-['']
      before:absolute
      before:-top-[8px]
      before:left-3
      before:w-3
      before:h-4
      before:rotate-47
      before:border-l
      before:border-t
      before:border-slate-400
      before:bg-slate-100">

        <p className="font-mono text-xs leading-snug text-slate-800">
          <strong className="font-bold">@username sobre One Piece: </strong>
          Estou adorando a atmosfera dessa história. Cada episódio!!
        </p>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-[2fr_1fr]">

        <Card
          titulo={
            <span className="flex items-center gap-2">
              <History size={19} strokeWidth={1.8} />
              Atividade recente
            </span>
          }
        >
          <AtividadeRecente itens={dados.atividade} />
        </Card>

        <Card
          titulo={
            <span className="flex items-center gap-2">
              <ChartNoAxesColumnIncreasing size={19} strokeWidth={1.8} />
              Estatísticas
            </span>
          }
        >
          <Estatisticas estatisticas={dados.estatisticas} />
        </Card>

      </div>
    </>
  );
}
