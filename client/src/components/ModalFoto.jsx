import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];

const botao =
  "w-full rounded-md border-2 border-black px-3 py-2 font-mono text-sm font-bold uppercase transition hover:translate-x-[1px] hover:translate-y-[1px]";

export default function ModalFoto({
  foto,
  nome,
  temFoto,
  onEscolher,
  onRemover,
  onClose,
  tipo = "foto",
}) {
  const inputRef = useRef(null);
  const [erro, setErro] = useState("");

  const ehCapa = tipo === "capa";
  const titulo = ehCapa ? "Editar foto de capa" : "Editar foto de perfil";
  const maxMB = ehCapa ? 5 : 2;
  const maxBytes = maxMB * 1024 * 1024;

  // Fecha o modal com a tecla Esc
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  function aoEscolher(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = ""; // permite escolher o mesmo arquivo de novo

    if (!arquivo) return;

    if (!TIPOS.includes(arquivo.type)) {
      return setErro("Use uma imagem JPG, PNG ou WebP.");
    }

    if (arquivo.size > maxBytes) {
      return setErro(`A imagem deve ter no máximo ${maxMB} MB.`);
    }

    setErro("");
    onEscolher(arquivo);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border-2 border-black bg-white p-5 text-center text-black shadow-[4px_4px_0_0_#000]"
      >
        <p className="font-mono text-sm font-bold uppercase tracking-wide">
          {titulo}
        </p>

        {ehCapa ? (
          <div className="mt-4 h-36 w-full overflow-hidden rounded-lg border-2 border-black bg-gradient-to-br from-slate-400 via-slate-300 to-slate-200">
            {foto ? (
              <img
                src={foto}
                alt="Prévia da capa"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center font-mono text-sm text-neutral-600">
                Sem capa
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto mt-4 h-32 w-32 overflow-hidden rounded-full border-2 border-black bg-slate-700">
            <Avatar
              src={foto}
              nome={nome}
              className="h-full w-full"
            />
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={aoEscolher}
          className="hidden"
        />

        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`${botao} bg-yellow-300 shadow-[2px_2px_0_0_#666]`}
          >
            enviar {ehCapa ? "capa" : "foto"}
          </button>

          {temFoto && (
            <button
              type="button"
              onClick={() => {
                onRemover();
                onClose();
              }}
              className={`${botao} bg-white text-red-600 hover:bg-red-50`}
            >
              remover {ehCapa ? "capa" : "foto"}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`${botao} bg-white`}
          >
            cancelar
          </button>
        </div>

        <p className="mt-3 text-xs text-neutral-500">
          JPG, PNG ou WebP, até {maxMB} MB
        </p>

        {erro && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}
