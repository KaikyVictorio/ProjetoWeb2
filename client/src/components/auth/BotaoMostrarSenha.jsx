// Botão "mostrar / ocultar" usado dentro dos campos de senha.
// `idCampo` é o id do input de senha que ele controla.

import { Eye, EyeOff } from "lucide-react";

export default function BotaoMostrarSenha({
  id,
  idCampo,
  mostrando,
  aoAlternar,
}) {
  return (
    <button
      id={id}
      type="button"
      onClick={aoAlternar}
      aria-label={mostrando ? "Ocultar senha" : "Mostrar senha"}
      aria-pressed={mostrando}
      aria-controls={idCampo}
      className="inline-flex items-center justify-center rounded p-2 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
    >
      {mostrando ? (
        <EyeOff size={20} strokeWidth={1.8} />
      ) : (
        <Eye size={20} strokeWidth={1.8} />
      )}
    </button>
  );
}
