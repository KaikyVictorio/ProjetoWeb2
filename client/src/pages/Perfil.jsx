import { useState } from "react";
import { Link, Navigate, Outlet, useNavigate, useParams } from "react-router-dom";
import Card from "../components/Card";
import MenuBotoes from "../components/MenuBotoes";
import { Carregando, MensagemErro } from "../components/Estado";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLogs } from "../context/LogsContext";
import { useApi } from "../hooks/useApi";
import Avatar from "../components/Avatar"
import ModalSeguidores from "../components/ModalSeguidores";

const fundo = "url('https://i.pinimg.com/1200x/6a/ea/b3/6aeab335de6da305174433beefbcdaed.jpg')";

// Layout do perfil. Serve para o meu perfil (/perfil) e para o de outras pessoas (/usuarios/:id).
// As páginas internas recebem { usuarioId, base, ehMeu, usuario } por useOutletContext().
function PerfilLayout({ usuarioId, base, ehMeu }) {
  const { usuario: eu } = useAuth();
  const { abrirModal } = useLogs();
  const navigate = useNavigate();
  const [erroSeguir, setErroSeguir] = useState("");
  const [modalLista, setModalLista] = useState(null);

  const { dados: usuario, carregando, erro, recarregar } = useApi(
    () => api.get(`/usuarios/${usuarioId}`),
    [usuarioId, eu?.id]
  );

  if (carregando && !usuario) {
    return <div className="mx-auto max-w-5xl px-4 py-10"><Carregando /></div>;
  }
  if (erro || !usuario) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Card>
          <MensagemErro erro={erro || "Usuário não encontrado."} onTentarDeNovo={recarregar} />
          <Link to="/" className="font-mono text-sm underline">voltar ao início</Link>
        </Card>
      </div>
    );
  }

  async function alternarSeguir() {
    if (!eu) return navigate("/login");
    setErroSeguir("");
    try {
      await (usuario.euSigo ? api.delete(`/usuarios/${usuario.id}/seguir`) : api.post(`/usuarios/${usuario.id}/seguir`));
      recarregar();
    } catch (e) {
      setErroSeguir(e.message);
    }
  }

  
return (
  <div
    className="bg-cover bg-center bg-fixed bg-repeat bg-size-[170px]"
    style={{ backgroundImage: fundo }}
  >
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-13 md:flex-row md:items-start">

      <aside className="w-full md:sticky md:top-4 md:w-67 md:shrink-0 space-y-6">

        <Card className="overflow-hidden rounded-xl outline outline-1 outline-offset-5 outline-slate-200 !p-0">

          <div className="relative -mx-2 -mt-2 mb-10">

              <div
              className="h-28 w-full bg-cover bg-center bg-gradient-to-br from-slate-400 via-slate-300 to-slate-200"
              style={{
                backgroundImage: usuario.capa
                  ? `url(${usuario.capa})`
                  : undefined
              }}
            />

            <div className="absolute -bottom-8 left-1 h-26 w-26
            overflow-hidden rounded-full border-4 border-white bg-slate-700 shadow-md">
              <Avatar
                src={usuario.foto}
                nome={usuario.nome}
                className="h-full w-full"
              />
            </div>

          </div>

          <div className="px-2 pb-3">

            <h1 className="mb-0! mt-2! text-[26px]! font-bold font-menu! leading-[1] text-left">
              {usuario.nome}
            </h1>

            <h3 className="mb-3 font-menu! text-[17px] text-neutral-700 text-left">
              @{usuario.usuario}
            </h3>

            {usuario.bio && (
              <p className="font-menu text-left text-[17px] text-black">
                {usuario.bio}
              </p>
            )}

            {usuario.infos.length > 0 && (
              <dl className="mt-2 font-menu text-sm">
                {usuario.infos.map((info) => (
                  <div
                    key={info.rotulo}
                    className="flex items-baseline justify-between gap-4 border-b border-dashed border-slate-400 py-3"
                  >
                    <dt className="font-bold">{info.rotulo}</dt>
                    <dd className="text-right">{info.valor}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3 font-menu">

              <button
                type="button"
                onClick={() => setModalLista("seguidores")}
                className="flex h-15 w-25 cursor-pointer flex-col items-center justify-center rounded-xl border border-slate-100 bg-white-100 transition hover:border-slate-300 hover:bg-neutral-50"
              >
                <strong className="text-xl leading-tight">
                  {usuario.seguidores}
                </strong>
                <span className="mt-1 text-xs text-neutral-600">
                  Seguidores
                </span>
              </button>

              <button
                type="button"
                onClick={() => setModalLista("seguindo")}
                className="flex h-15 w-25 cursor-pointer flex-col items-center justify-center rounded-xl border border-slate-100 bg-white-100 transition hover:border-slate-300 hover:bg-neutral-50"
              >
                <strong className="text-xl leading-tight">
                  {usuario.seguindo}
                </strong>
                <span className="mt-1 text-xs text-neutral-700">
                  Seguindo
                </span>
              </button>

            </div>

            {ehMeu ? (
              <Link
                to="/perfil/editar"
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gray-700 px-5 py-2 font-menu text-sm font-semibold tracking-wide text-white shadow-sm transition-all duration-200 hover:bg-gray-700 hover:shadow-md active:scale-[0.98]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                </svg>
                Editar perfil
              </Link>
            ) : (
              <button
                type="button"
                onClick={alternarSeguir}
                className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2 font-menu text-base font-semibold tracking-wide shadow-sm transition-all duration-200 active:scale-[0.98] ${
                  usuario.euSigo
                    ? "border border-slate-400 bg-white text-gray-800 hover:bg-neutral-100"
                    : "bg-gray-800 text-white hover:bg-gray-700 hover:shadow-md"
                }`}
              >
                {usuario.euSigo ? (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    Seguindo
                  </>
                ) : (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="10" cy="7" r="4" />
                      <line x1="19" y1="8" x2="19" y2="14" />
                      <line x1="22" y1="11" x2="16" y2="11" />
                    </svg>
                    Seguir
                  </>
                )}
              </button>
            )}

            {erroSeguir && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {erroSeguir}
              </p>
            )}

          </div>
        </Card>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <MenuBotoes
          base={base}
          onNovoLog={ehMeu ? () => abrirModal() : undefined}
        />
        <Outlet context={{ usuarioId: usuario.id, usuario, base, ehMeu }} />
      </div>

    </div>
    {modalLista && (
      <ModalSeguidores
        usuarioId={usuario.id}
        tipo={modalLista}
        ehMeu={ehMeu}
        onClose={() => setModalLista(null)}
        onMudou={recarregar}
      />
    )}
  </div>
);
}


export function PerfilMeu() {
  const { usuario } = useAuth();
  return <PerfilLayout key={usuario.id} usuarioId={usuario.id} base="/perfil" ehMeu />;
}

export function PerfilPublico() {
  const { id } = useParams();
  const { usuario } = useAuth();
  // O próprio perfil sempre abre na versão editável
  if (usuario && String(usuario.id) === id) return <Navigate to="/perfil" replace />;
  return <PerfilLayout key={id} usuarioId={id} base={`/usuarios/${id}`} ehMeu={false} />;
}
