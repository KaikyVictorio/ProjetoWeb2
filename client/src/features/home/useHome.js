import { useApi } from '../../hooks/useApi';
import {
  carregarAtividadeAmigos,
  carregarDestaques,
  carregarListasRecentes,
  carregarReviewsRecentes,
  carregarResumoUsuario,
} from './api/homeService';

// Carrega cada seção da Home de forma independente usando o hook padrão useApi.
export default function useHome(usuarioId, versaoLogs = 0) {
  const catalogo = useApi(() => carregarDestaques(12), []);
  const listas = useApi(() => carregarListasRecentes(), []);
  const reviews = useApi(() => carregarReviewsRecentes(), [versaoLogs]);
  const amigos = useApi(
    () => (usuarioId ? carregarAtividadeAmigos() : Promise.resolve([])),
    [usuarioId, versaoLogs]
  );
  const resumo = useApi(
    () => (usuarioId ? carregarResumoUsuario(usuarioId) : Promise.resolve(null)),
    [usuarioId, versaoLogs]
  );

  return { catalogo, listas, reviews, amigos, resumo };
}
