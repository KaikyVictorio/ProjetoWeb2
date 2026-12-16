import { useCallback, useEffect, useMemo, useState } from 'react';
import './home.css';
import useHome from './useHome';
import { setWishlist } from './api/homeService';
import { ROTAS, chaveObra } from './homeUtils';
import Hero from './components/Hero';
import HomeSkeleton from './components/HomeSkeleton';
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
  const { data, loading, error, reload } = useHome();
  const [overrides, setOverrides] = useState(() => new Map());

  const wishlistInicial = useMemo(() => {
    if (!data) return new Set();
    const todas = [...data.emAlta, ...data.destaques.livros, ...data.destaques.series, ...data.destaques.jogos];
    return new Set(todas.filter((o) => o.naWishlist).map(chaveObra));
  }, [data]);

  const wishlist = useMemo(() => {
    if (overrides.size === 0) return wishlistInicial;
    const merged = new Set(wishlistInicial);
    for (const [k, v] of overrides) {
      if (v) merged.add(k);
      else merged.delete(k);
    }
    return merged;
  }, [wishlistInicial, overrides]);

  const recarregar = useCallback(() => {
    setOverrides(new Map());
    reload();
  }, [reload]);

  const alternarWishlist = useCallback(
    async (obra) => {
      const chave = chaveObra(obra);
      const ativar = !wishlist.has(chave);
      const aplicar = (ligado) =>
        setOverrides((prev) => {
          const novo = new Map(prev);
          novo.set(chave, ligado);
          return novo;
        });

      aplicar(ativar); 
      try {
        await setWishlist(obra, ativar);
      } catch (e) {
        console.error('[home] não foi possível atualizar a wishlist:', e);
        aplicar(!ativar); // desfaz se o back-end recusar
      }
    },
    [wishlist],
  );

  // TODO: troque pelo que o seu menu usa para abrir o pop-up de "Novo log"
  // (ex.: setOpen(true) de um contexto, navigate('?novoLog=1'), etc.).
  const abrirNovoLog = () => {
    console.warn('[home] ligue o botão "Novo log" ao pop-up existente ');
  };

  return (
    <div className="home-root bg-white">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {loading && <HomeSkeleton />}

        {!loading && error && (
          <div className="mx-auto max-w-md rounded-2xl border border-[#e3e3e3] p-8 text-center">
            <p className="hm-serif text-xl font-bold">Não conseguimos carregar a página inicial.</p>
            <p className="mt-2 text-sm text-neutral-600">Verifique sua conexão e tente de novo.</p>
            <button
              type="button"
              onClick={recarregar}
              className="mt-5 rounded-lg border border-[#17171a] bg-[#F8C93E] px-4 py-2 text-sm font-semibold shadow-[0_2px_0_#17171a]"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && data && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <main className="min-w-0 space-y-8">
              <Hero hero={data.hero} onNovoLog={abrirNovoLog} />

              <SecaoCarrossel
                titulo="Em alta"
                icon="star"
                obras={data.emAlta}
                verTodos={ROTAS.emAlta}
                wishlist={wishlist}
                onToggleWishlist={alternarWishlist}
              />
              <SecaoCarrossel
                titulo="Destaques em livros"
                icon="book"
                obras={data.destaques.livros}
                verTodos={ROTAS.tipo('livro')}
                wishlist={wishlist}
                onToggleWishlist={alternarWishlist}
              />
              <SecaoCarrossel
                titulo="Destaques em séries"
                icon="tv"
                obras={data.destaques.series}
                verTodos={ROTAS.tipo('serie')}
                wishlist={wishlist}
                onToggleWishlist={alternarWishlist}
              />
              <SecaoCarrossel
                titulo="Destaques em jogos"
                icon="gamepad"
                obras={data.destaques.jogos}
                verTodos={ROTAS.tipo('jogo')}
                wishlist={wishlist}
                onToggleWishlist={alternarWishlist}
              />

              <ListasDestaque listas={data.listas} />
              <ReviewsSemana reviews={data.reviews} />
            </main>

            {/* top-24 deixa espaço para o menu do topo; ajuste se o seu menu for mais alto/baixo */}
            <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
              <SidebarDireita me={data.me} />
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
