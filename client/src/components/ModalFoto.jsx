import { useEffect, useRef, useState } from "react";
import Avatar from "./Avatar";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

const botao =
  "w-full rounded-md border-2 border-black px-3 py-2 font-mono text-sm font-bold uppercase transition hover:translate-x-[1px] hover:translate-y-[1px]";

export default function ModalFoto({ foto, nome, temFoto, onEscolher, onRemover, onClose }) {
  const inputRef = useRef(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  function aoEscolher(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = ""; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;

    if (!TIPOS.includes(arquivo.type)) return setErro("Use uma imagem JPG, PNG ou WebP.");
    if (arquivo.size > MAX_BYTES) return setErro("A imagem deve ter no máximo 2 MB.");

    onEscolher(arquivo);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Foto de perfil"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-xl border-2 border-black bg-white p-5 text-center text-black shadow-[4px_4px_0_0_#000]"
      >
        <p className="font-mono text-sm font-bold uppercase tracking-wide">Foto de perfil</p>

        <div className="mx-auto mt-4 h-32 w-32 overflow-hidden rounded-full border-2 border-black bg-slate-700">
          <Avatar src={foto} nome={nome} className="h-full w-full" />
        </div>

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
            enviar foto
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
              remover foto
            </button>
          )}

          <button type="button" onClick={onClose} className={`${botao} bg-white`}>
            cancelar
          </button>
        </div>

        <p className="mt-3 text-xs text-neutral-500">JPG, PNG ou WebP, até 2 MB</p>
        {erro && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {erro}
          </p>
        )}
      </div>
    </div>
  );
}