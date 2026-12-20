import { useEffect, useState } from 'react';
import BotaoNovoLog from '../../../components/BotaoNovoLog';
import { useAuth } from '../../../context/AuthContext';
import { useLogs } from '../../../context/LogsContext';

const HERO_IMAGES = [
  '/hero.jpg',
  '/hero-1.jpg',
  '/hero-2.jpg',
];

const SLIDE_INTERVAL_MS = 7000;

const HERO_IMAGE_FADE =
  'linear-gradient(to right, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.95) 7%, rgba(0, 0, 0, 0.80) 10%, rgba(0, 0, 0, 0.50) 13%, rgba(0, 0, 0, 0.20) 16.5%, rgba(0, 0, 0, 0.05) 18.5%, rgba(0, 0, 0, 0) 20%, rgba(0, 0, 0, 0) 80%, rgba(0, 0, 0, 0.05) 81.5%, rgba(0, 0, 0, 0.20) 83.5%, rgba(0, 0, 0, 0.50) 87%, rgba(0, 0, 0, 0.80) 90%, rgba(0, 0, 0, 0.95) 93%, rgba(0, 0, 0, 0.95) 100%)';

export default function Hero() {
  const { usuario } = useAuth();
  const { abrirModal } = useLogs();
  const [indiceAtual, setIndiceAtual] = useState(0);

  useEffect(() => {
    HERO_IMAGES.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    let timer = null;

    const iniciar = () => {
      if (timer || document.hidden) return;
      timer = window.setInterval(() => {
        setIndiceAtual((prev) => (prev + 1) % HERO_IMAGES.length);
      }, SLIDE_INTERVAL_MS);
    };

    const parar = () => {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const aoMudarVisibilidade = () => {
      if (document.hidden) parar();
      else iniciar();
    };

    iniciar();
    document.addEventListener('visibilitychange', aoMudarVisibilidade);

    return () => {
      parar();
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    };
  }, []);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#d9d9d9] bg-[#ffffff] shadow-[0_2px_0_rgba(0,0,0,0.05),0_18px_30px_-22px_rgba(0,0,0,0.35)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <div
          className="absolute -bottom-10 -left-6 h-[110px] w-[140px] rounded-full blur-2xl sm:h-[140px] sm:w-[180px] lg:-bottom-12 lg:-left-8 lg:h-[175px] lg:w-[230px]"
          style={{
            background:
              'radial-gradient(circle, rgba(122, 138, 225, 0.78) 0%, rgba(122, 138, 225, 0.35) 45%, rgba(122, 138, 225, 0) 75%)',
          }}
        />
        <div
          className="absolute -bottom-12 left-[48%] h-[100px] w-[130px] -translate-x-1/2 rounded-full blur-2xl sm:h-[130px] sm:w-[175px] lg:-bottom-14 lg:h-[160px] lg:w-[220px]"
          style={{
            background:
              'radial-gradient(circle, rgba(241, 211, 127, 0.85) 0%, rgba(241, 211, 127, 0.40) 45%, rgba(241, 211, 127, 0) 75%)',
          }}
        />
        <div
          className="absolute -bottom-10 -right-6 h-[110px] w-[140px] rounded-full blur-2xl sm:h-[140px] sm:w-[180px] lg:-bottom-12 lg:-right-8 lg:h-[175px] lg:w-[230px]"
          style={{
            background:
              'radial-gradient(circle, rgba(117, 217, 230, 0.78) 0%, rgba(117, 217, 230, 0.35) 45%, rgba(117, 217, 230, 0) 75%)',
          }}
        />
      </div>

      <div className={`relative z-10 flex flex-col items-start pt-0 text-left ${usuario ? 'pb-4 lg:pb-14' : 'pb-5 sm:pb-6'}`}>
        <div className="relative w-full bg-black">
          <div className="relative mx-auto h-[190px] w-[82%] sm:h-[250px] sm:w-[84%] md:h-[290px] lg:h-[320px] lg:w-[86%]">
            {HERO_IMAGES.map((src, index) => (
              <img
                key={src}
                src={src}
                alt="Livros, séries e jogos"
                loading="eager"
                decoding="async"
                aria-hidden={index !== indiceAtual}
                className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-[1800ms] ease-in-out motion-reduce:transition-none ${
                  index === indiceAtual ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{ background: HERO_IMAGE_FADE }}
          />
        </div>

        <div className="mt-4 w-full px-5 sm:mt-5 sm:px-7 md:px-8">
          <p className="font-menu text-base font-medium leading-snug text-neutral-700 sm:text-lg md:text-[20px]">
            Bem vindo ao seu novo diário de livros, séries e jogos!
          </p>

          <h1 className="m-0! mt-2! max-w-[1220px] font-menu! text-[28px]! font-bold! leading-[1.12]! tracking-[-0.02em]! text-black! sm:text-[38px]! lg:text-[46px]!">
            Catalogue suas mídias favoritas e deixe os seus amigos saberem o que você está curtindo agora.
          </h1>
        </div>

        {usuario && (
          <div className="mt-4 flex w-full justify-end px-5 sm:px-7 lg:mt-0 lg:px-0">
            <BotaoNovoLog
              onClick={() => abrirModal()}
              className="lg:absolute lg:bottom-4 lg:right-5"
            />
          </div>
        )}
      </div>
    </section>
  );
}
