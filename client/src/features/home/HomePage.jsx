import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './home.css';
import useHome from './useHome';
import { importarObraCatalogo, setWishlist } from './api/homeService';
import { ROTAS, chaveObra } from './homeUtils';
import { useAuth } from '../../context/AuthContext';
import { useLogs } from '../../context/LogsContext';
import { Carregando, MensagemErro } from '../../components/Estado';
import Hero from './components/Hero';
import ListasDestaque from './components/ListasDestaque';
import ReviewsSemana from './components/ReviewsSemana';
import SecaoCarrossel from './components/SecaoCarrossel';
import SidebarDireita from './components/SidebarDireita';

const FONTES =
  'https://fonts.googleapis.com/css2?family=Caveat:wght@500&family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap';

function useFontesDaHome() {
  useEffect(() => {
    if (document.getElementById('home-fonts')) return;
    const link = document.createElement('link');
    link.id = 'home-fonts';
    link.rel = 'stylesheet';
    link.href = FONTES;
    document.head.appendChild(link);
  }, []);
}

export default function HomePage() {
  useFontesDaHome();

  const navigate = useNavigate();
  const { usuario } = useAuth();
  const { versao } = useLogs();
  const { catalogo, listas, reviews, amigos, resumo } = useHome(usuario?.id, versao);

  const [overrides, setOverrides] = useState(() => new Map());
  const [importandoId, setImportandoId] = useState(null);
  const [idsImportados, setIdsImportados] = useState(() => new Map());
  const [erroAcao, setErroAcao] = useState('');

  // Aplica ids recém-importados sobre as obras do catálogo
  const aplicarLocais = useCallback(
    (lista = []) => {
      if (idsImportados.size === 0) return lista;
      return lista.map((o) => {
        const localId = o.localId ?? idsImportados.get(o.id);
        return localId ? { ...o, localId } : o;
      });
    },
    [idsImportados]
  );

  const dadosCatalogo = catalogo.dados;
  const emAlta = useMemo(() => aplicarLocais(dadosCatalogo?.emAlta), [dadosCatalogo, aplicarLocais]);
  const livros = useMemo(() => aplicarLocais(dadosCatalogo?.destaques?.livros), [dadosCatalogo, aplicarLocais]);
  const series = useMemo(() => aplicarLocais(dadosCatalogo?.destaques?.series), [dadosCatalogo, aplicarLocais]);
  const jogos = useMemo(() => aplicarLocais(dadosCatalogo?.destaques?.jogos), [dadosCatalogo, aplicarLocais]);

  const wishlistInicial = useMemo(() => {
    const todas = [...emAlta, ...livros, ...series, ...jogos];
    return new Set(todas.filter((o) => o.naWishlist).map(chaveObra));
  }, [emAlta, livros, series, jogos]);

  const wishlist = useMemo(() => {
    if (overrides.size === 0) return wishlistInicial;
    const merged = new Set(wishlistInicial);
    for (const [k, v] of overrides) {
      if (v) merged.add(k);
      else merged.delete(k);
    }
    return merged;
  }, [wishlistInicial, overrides]);

  const abrirObra = useCallback(
    async (obra) => {
      if (obra.localId) {
        navigate(ROTAS.obra(obra));
        return;
      }
      if (!usuario) {
        navigate(ROTAS.login);
        return;
      }
      const chave = chaveObra(obra);
      setErroAcao('');
      setImportandoId(chave);
      try {
        const importada = await importarObraCatalogo(obra);
        setIdsImportados((prev) => new Map(prev).set(obra.id, importada.id));
        navigate(`/obras/${importada.id}`);
      } catch (e) {
        setErroAcao(e.message);
      } finally {
        setImportandoId(null);
      }
    },
    [navigate, usuario]
  );

  const alternarWishlist = useCallback(
    async (obra) => {
      if (!usuario) {
        navigate(ROTAS.login);
        return;
      }
      const chave = chaveObra(obra);
      const ativar = !wishlist.has(chave);

      const aplicar = (ligado) =>
        setOverrides((prev) => {
          const novo = new Map(prev);
          novo.set(chave, ligado);
          return novo;
        });

      setErroAcao('');
      aplicar(ativar);
      try {
        await setWishlist(obra, ativar);
      } catch (e) {
        setErroAcao(e.message);
        aplicar(!ativar);
      }
    },
    [navigate, usuario, wishlist]
  );

  const estatisticas = resumo.dados?.estatisticas;
  const atividadesAmigos = amigos.dados ?? [];

  return (
    <div className="home-root bg-white">
      <div className="mx-auto w-full max-w-[1450px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="space-y-8">

          {/* HERO: largura total da main + sidebar */}
          <section className="w-full min-w-0">
            <Hero />
          </section>

          {/* CONTEÚDO + SIDEBAR */}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <main className="min-w-0 space-y-8">
              {erroAcao && <MensagemErro erro={erroAcao} />}

              {catalogo.erro && (
                <MensagemErro erro={catalogo.erro} onTentarDeNovo={catalogo.recarregar} />
              )}
              {catalogo.carregando && !dadosCatalogo && <Carregando />}

              {dadosCatalogo && (
                <>
                  <SecaoCarrossel
                    titulo="Em alta"
                    icon="star"
                    obras={emAlta}
                    wishlist={wishlist}
                    onToggleWishlist={alternarWishlist}
                    onAbrirObra={abrirObra}
                    importandoId={importandoId}
                  />

                  <SecaoCarrossel
                    titulo="Destaques em livros"
                    icon="book"
                    obras={livros}
                    wishlist={wishlist}
                    onToggleWishlist={alternarWishlist}
                    onAbrirObra={abrirObra}
                    importandoId={importandoId}
                  />

                  <SecaoCarrossel
                    titulo="Destaques em séries"
                    icon="tv"
                    obras={series}
                    wishlist={wishlist}
                    onToggleWishlist={alternarWishlist}
                    onAbrirObra={abrirObra}
                    importandoId={importandoId}
                  />

                  <SecaoCarrossel
                    titulo="Destaques em jogos"
                    icon="gamepad"
                    obras={jogos}
                    wishlist={wishlist}
                    onToggleWishlist={alternarWishlist}
                    onAbrirObra={abrirObra}
                    importandoId={importandoId}
                  />
                </>
              )}

              {listas.erro && (
                <MensagemErro erro={listas.erro} onTentarDeNovo={listas.recarregar} />
              )}
              {!listas.erro && listas.dados?.length > 0 && (
                <ListasDestaque listas={listas.dados} meuId={usuario?.id} />
              )}

              {reviews.erro && (
                <MensagemErro erro={reviews.erro} onTentarDeNovo={reviews.recarregar} />
              )}
              {!reviews.erro && reviews.dados?.length > 0 && (
                <ReviewsSemana reviews={reviews.dados} meuId={usuario?.id} />
              )}
            </main>

            <aside className="min-w-0 space-y-5 lg:top-24 lg:self-start items-start">
              <SidebarDireita
                estatisticas={estatisticas}
                carregandoResumo={resumo.carregando}
                erroResumo={resumo.erro}
                onRecarregarResumo={resumo.recarregar}
                atividadesAmigos={atividadesAmigos}
                carregandoAmigos={amigos.carregando}
                erroAmigos={amigos.erro}
                onRecarregarAmigos={amigos.recarregar}
              />
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
