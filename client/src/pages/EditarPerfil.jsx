import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Card from "../components/Card";
import Avatar from "../components/Avatar";
import ModalFoto from "../components/ModalFoto";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";

const campo =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 outline-none transition placeholder:text-neutral-400 hover:border-neutral-400 focus:border-neutral-500 focus:ring-2 focus:ring-yellow-300/70";

const botao =
  "rounded-sm border px-3 py-2 font-menu text-sm font-bold uppercase transition hover:translate-x-[1px] hover:translate-y-[1px]";

const opcoesInfoPerfil = [
  "idade",
  "from",
  "de",
  "profissão",
  "cursando",
  "minha música",
  "filme favorito",
  "livro favorito",
  "série favorita",
  "jogo favorito",
  "atualmente obcecado por",
  "nerd certificado sobre",
  "meu universo fictício de conforto",
  "meu personagem de conforto",
  "meu fandom",
  "eu, em 3 palavras",
];

function Secao({ titulo, children }) {
  return (
    <section className="space-y-4">
      <p className="border-b border-dashed border-neutral-400 pb-1 font-menu text-sm font-bold uppercase tracking-widest text-neutral-700">
        {titulo}
      </p>
      {children}
    </section>
  );
}

function Contador({ atual, max }) {
  return (
    <span className={`font-menu text-sm ${atual >= max ? "font-bold text-red-600" : "text-neutral-600"}`}>
      {atual}/{max}
    </span>
  );
}

export default function EditarPerfil() {
  const { usuario, atualizarUsuario, sair } = useAuth();
  const navigate = useNavigate();

  const infosOriginais = usuario.infos ?? [];

  const [nome, setNome] = useState(usuario.nome);
  const [bio, setBio] = useState(usuario.bio ?? "");
  const [infos, setInfos] = useState(infosOriginais);

  const [arquivo, setArquivo] = useState(null);
  const [remover, setRemover] = useState(false);
  const [modalFoto, setModalFoto] = useState(false);

  const [arquivoCapa, setArquivoCapa] = useState(null);
  const [removerCapa, setRemoverCapa] = useState(false);
  const [modalCapa, setModalCapa] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [confirmando, setConfirmando] = useState(false);

  const previa = useMemo(
    () => (arquivo ? URL.createObjectURL(arquivo) : ""),
    [arquivo]
  );

  const previaCapa = useMemo(
    () => (arquivoCapa ? URL.createObjectURL(arquivoCapa) : ""),
    [arquivoCapa]
  );

  // Revoga cada prévia isoladamente para não invalidar a outra ao trocar só uma
  useEffect(() => {
    return () => {
      if (previa) URL.revokeObjectURL(previa);
    };
  }, [previa]);

  useEffect(() => {
    return () => {
      if (previaCapa) URL.revokeObjectURL(previaCapa);
    };
  }, [previaCapa]);

  const fotoExibida = remover
    ? ""
    : previa || usuario.foto || "";

  const capaExibida = removerCapa
    ? ""
    : previaCapa || usuario.capa || "";

  const alterado =
    nome !== usuario.nome ||
    bio !== (usuario.bio ?? "") ||
    JSON.stringify(infos) !== JSON.stringify(infosOriginais) ||
    Boolean(arquivo) ||
    remover ||
    Boolean(arquivoCapa) ||
    removerCapa;

  function escolherFoto(arq) {
    setArquivo(arq);
    setRemover(false);
  }

  function removerFoto() {
    setArquivo(null);
    setRemover(true);
  }

  function desfazerFoto() {
    setArquivo(null);
    setRemover(false);
  }

  function escolherCapa(arq) {
    setArquivoCapa(arq);
    setRemoverCapa(false);
  }

  function removerCapaPerfil() {
    setArquivoCapa(null);
    setRemoverCapa(true);
  }

  function desfazerCapa() {
    setArquivoCapa(null);
    setRemoverCapa(false);
  }

  function mudarInfo(indice, chave, valor) {
    setInfos((atuais) =>
      atuais.map((info, i) =>
        i === indice ? { ...info, [chave]: valor } : info
      )
    );
  }

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setSalvando(true);

    try {
      let fotoFinal = usuario.foto ?? "";
      let capaFinal = usuario.capa ?? "";

      // Salvar foto de perfil
      if (arquivo) {
        const form = new FormData();
        form.append("foto", arquivo);

        const resposta = await api.post("/usuarios/me/foto", form);
        fotoFinal = resposta.foto;
      } else if (remover) {
        await api.delete("/usuarios/me/foto");
        fotoFinal = "";
      }

      // Salvar capa
      if (arquivoCapa) {
        const form = new FormData();
        form.append("capa", arquivoCapa);

        const resposta = await api.post("/usuarios/me/capa", form);
        capaFinal = resposta.capa;
      } else if (removerCapa) {
        await api.delete("/usuarios/me/capa");
        capaFinal = "";
      }

      const infosLimpas = infos.filter(
        (i) => (i.rotulo ?? "").trim() || (i.valor ?? "").trim()
      );

      const { usuario: atualizado } = await api.put("/usuarios/me", {
        nome,
        bio,
        foto: fotoFinal,
        capa: capaFinal,
        infos: infosLimpas,
      });

      atualizarUsuario(atualizado);
      navigate("/perfil");

    } catch (e2) {
      setErro(e2.message);
      setSalvando(false);
    }
  }

  async function excluirConta() {
    setErro("");

    try {
      await api.delete("/usuarios/me");
      sair();
      navigate("/");
    } catch (e) {
      setErro(e.message);
      setConfirmando(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <Card>
        <p className="mb-6! border-b border-black pb-2 text-left font-menu font-bold text-[26px] tracking-wide">
          Editar perfil
        </p>

        <div className="mb-6 text-left">
          <p className="mb-2 font-menu text-base font-semibold text-neutral-800">
            Capa do perfil
          </p>

          <div className="relative">
            <button
              type="button"
              onClick={() => setModalCapa(true)}
              aria-label="Alterar capa do perfil"
              className="group relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border-2 border-black bg-gradient-to-br from-slate-400 via-slate-300 to-slate-200 outline-offset-2 focus-visible:outline-2 focus-visible:outline-yellow-400"
            >
              {capaExibida ? (
                <img
                  src={capaExibida}
                  alt="Capa do perfil"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-menu text-sm text-neutral-700">
                  Adicionar capa ao perfil
                </span>
              )}

              <span className="absolute inset-0 grid place-items-center bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setModalCapa(true)}
              aria-label="Editar capa"
              className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full border-2 border-black bg-yellow-300 shadow-[2px_2px_0_0_#000] transition hover:translate-x-[1px] hover:translate-y-[1px]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          </div>

          {(arquivoCapa || removerCapa) && (
            <p className="mt-3 font-menu text-sm text-neutral-800">
              {arquivoCapa
                ? "Nova capa escolhida"
                : "Capa será removida"}{" "}
              ·{" "}
              <button
                type="button"
                onClick={desfazerCapa}
                className="font-bold underline hover:text-black"
              >
                desfazer
              </button>
            </p>
          )}
        </div>

        <div className="mb-8 flex items-center gap-5 text-left">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setModalFoto(true)}
              aria-label="Alterar foto de perfil"
              className="group block h-28 w-28 overflow-hidden rounded-full border-2 border-black bg-slate-700 outline-offset-2 focus-visible:outline-2 focus-visible:outline-yellow-400"
            >
              <Avatar
                src={fotoExibida}
                nome={nome}
                className="h-full w-full"
              />

              <span className="absolute inset-0 grid place-items-center rounded-full bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7 text-white"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setModalFoto(true)}
              aria-label="Editar foto"
              className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full border-2 border-black bg-yellow-300 shadow-[2px_2px_0_0_#000] transition hover:translate-x-[1px] hover:translate-y-[1px]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          </div>

          <div className="min-w-0">
            <p className="truncate font-menu text-xl font-bold text-neutral-900">
              {nome || usuario.nome}
            </p>
            <p className="font-menu text-base text-neutral-800">
              @{usuario.usuario}
            </p>
            <p className="truncate font-menu text-sm text-neutral-700">
              {usuario.email}
            </p>

            {(arquivo || remover) && (
              <p className="mt-2 font-menu text-sm text-neutral-800">
                {arquivo ? "Nova foto escolhida" : "Foto será removida"} ·{" "}
                <button
                  type="button"
                  onClick={desfazerFoto}
                  className="font-bold underline hover:text-black"
                >
                  desfazer
                </button>
              </p>
            )}
          </div>
        </div>

        <form onSubmit={salvar} className="space-y-8 text-left">
          <Secao titulo="Sobre você">
            <label className="block">
              <span className="mb-1 flex items-baseline justify-between font-menu text-base font-semibold text-neutral-800">
                Nome
                <Contador atual={nome.length} max={60} />
              </span>
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={60}
                required
                className={campo}
              />
            </label>

            <label className="block">
              <span className="mb-1 flex items-baseline justify-between font-menu text-base font-semibold text-neutral-800">
                Bio
                <Contador atual={bio.length} max={300} />
              </span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder="Conte um pouco sobre você"
                className={`${campo} resize-none`}
              />
            </label>
          </Secao>

          <Secao titulo="Informações do perfil">
            <p className="-mt-2 mb-5! font-menu text-sm text-neutral-700">
              Aparecem na sua barra lateral. Você escolhe o que mostrar,
              como curso ou artista favorito :)
            </p>

            <ul className="space-y-2">
              {infos.map((info, i) => (
                <li key={i} className="flex items-center gap-2">
                  <select
                    value={info.rotulo}
                    onChange={(e) =>
                      mudarInfo(i, "rotulo", e.target.value)
                    }
                    aria-label="Tipo de informação"
                    className={`${campo} w-1/3`}
                  >
                    <option value="" disabled>
                      Selecione uma opção
                    </option>

                    {/* Mantém visíveis rótulos antigos que não estejam na lista. */}
                    {info.rotulo &&
                      !opcoesInfoPerfil.includes(info.rotulo) && (
                        <option value={info.rotulo}>{info.rotulo}</option>
                      )}

                    {opcoesInfoPerfil.map((opcao) => (
                      <option key={opcao} value={opcao}>
                        {opcao}
                      </option>
                    ))}
                  </select>

                  <input
                    value={info.valor}
                    onChange={(e) =>
                      mudarInfo(i, "valor", e.target.value)
                    }
                    maxLength={60}
                    placeholder="ex.: 20"
                    aria-label="Valor"
                    className={campo}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setInfos((atuais) =>
                        atuais.filter((_, j) => j !== i)
                      )
                    }
                    aria-label="Remover informação"
                    className="shrink-0 rounded-md px-2 text-2xl text-neutral-600 transition hover:bg-red-50 hover:text-red-600"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>

            {infos.length < 8 && (
              <button
                type="button"
                onClick={() =>
                  setInfos((atuais) => [
                    ...atuais,
                    { rotulo: "", valor: "" },
                  ])
                }
                className={`${botao} border-black bg-white text-black`}
              >
                [+] adicionar informação
              </button>
            )}
          </Secao>

          {erro && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 font-menu text-base text-red-800"
            >
              {erro}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-neutral-300 pt-5">
            <button
              type="submit"
              disabled={!alterado || salvando}
              className={`${botao} p-2! border-black bg-yellow-300 text-black shadow-[2px_2px_0_0_#666] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-x-0 disabled:hover:translate-y-0`}
            >
              {salvando ? "salvando..." : "salvar"}
            </button>

            <Link
              to="/perfil"
              className={`${botao} p-2! border-black bg-white text-black`}
            >
              cancelar
            </Link>

            {alterado && !salvando && (
              <span className="font-menu text-sm text-neutral-700">
                alterações não salvas
              </span>
            )}
          </div>
        </form>

        <div className="mt-10 rounded-lg border border-dashed border-red-300 p-4 text-left">
          <p className="font-menu text-sm font-bold uppercase tracking-widest text-red-700">
            Zona de perigo
          </p>

          <p className="mt-1 font-menu text-base text-neutral-800">
            Excluir a conta apaga seus logs, listas e tudo que ela tem.
            Não dá para desfazer.
          </p>

          <div className="mt-3">
            {confirmando ? (
              <span className="flex flex-wrap items-center gap-2 font-menu text-base text-neutral-900">
                Apagar a conta e tudo que ela tem?

                <button
                  type="button"
                  onClick={excluirConta}
                  className={`${botao} border-black bg-red-500 text-white`}
                >
                  sim
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmando(false)}
                  className={`${botao} border-black bg-white text-black`}
                >
                  não
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmando(true)}
                className={`${botao} border-black bg-white text-red-600 hover:bg-red-50`}
              >
                excluir conta
              </button>
            )}
          </div>
        </div>
      </Card>

      {modalFoto && (
        <ModalFoto
          tipo="foto"
          foto={fotoExibida}
          nome={nome}
          temFoto={Boolean(fotoExibida)}
          onEscolher={escolherFoto}
          onRemover={removerFoto}
          onClose={() => setModalFoto(false)}
        />
      )}

      {modalCapa && (
        <ModalFoto
          tipo="capa"
          foto={capaExibida}
          nome={nome}
          temFoto={Boolean(capaExibida)}
          onEscolher={escolherCapa}
          onRemover={removerCapaPerfil}
          onClose={() => setModalCapa(false)}
        />
      )}
    </div>
  );
}
