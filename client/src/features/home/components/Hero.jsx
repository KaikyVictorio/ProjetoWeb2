import BotaoNovoLog from '../../../components/BotaoNovoLog';
import { useAuth } from '../../../context/AuthContext';
import { useLogs } from '../../../context/LogsContext';

const HERO_IMAGE_URL = '/hero.jpg';

const HERO_GRADIENT = [
  'radial-gradient(52% 68% at 10% 88%, rgba(122, 138, 225, 0.52), transparent 72%)',
  'radial-gradient(52% 68% at 90% 88%, rgba(117, 217, 230, 0.54), transparent 72%)',
  'radial-gradient(58% 68% at 50% 100%, rgba(241, 211, 127, 0.58), transparent 72%)',
  'radial-gradient(40% 55% at 28% 72%, rgba(241, 211, 127, 0.30), transparent 70%)',
  'radial-gradient(40% 55% at 72% 72%, rgba(122, 138, 225, 0.28), transparent 70%)',
].join(', ');

const HERO_IMAGE_FADE =
  'linear-gradient(to right, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.85) 8%, rgba(0, 0, 0, 0.55) 18%, rgba(0, 0, 0, 0.22) 28%, rgba(0, 0, 0, 0) 38%, rgba(0, 0, 0, 0) 62%, rgba(0, 0, 0, 0.22) 72%, rgba(0, 0, 0, 0.55) 82%, rgba(0, 0, 0, 0.85) 92%, rgba(0, 0, 0, 0.95) 100%)';

export default function Hero() {
  const { usuario } = useAuth();
  const { abrirModal } = useLogs();

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#d9d9d9] bg-[#ffffff] shadow-[0_2px_0_rgba(0,0,0,0.05),0_18px_30px_-22px_rgba(0,0,0,0.35)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{ background: HERO_GRADIENT }}
      />

      <div className={`relative z-10 flex flex-col items-start pt-0 text-left ${usuario ? 'pb-4 lg:pb-14' : 'pb-5 sm:pb-6'}`}>
        <div className="relative w-full bg-black">
          <div className="mx-auto h-[190px] w-[82%] sm:h-[250px] sm:w-[84%] md:h-[290px] lg:h-[320px] lg:w-[86%]">
            <img
              src={HERO_IMAGE_URL}
              alt="Livros, séries e jogos"
              className="h-full w-full object-cover"
            />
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
