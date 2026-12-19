import { useOutletContext } from "react-router-dom";
import { NavLink } from "react-router-dom";
import BotaoNovoLog from "./BotaoNovoLog";

const itens = (base) => [
  { to: base, label: "perfil", end: true },
  { to: `${base}/favoritos`, label: "favoritos" },
  { to: `${base}/acervo`, label: "acervo" },
  { to: `${base}/logs`, label: "logs" },
  { to: `${base}/listas`, label: "listas" },
  { to: `${base}/wishlist`, label: "wishlist" },
];

export const base =
  "rounded-full border border-gray px-3 py-2 font-mono text-[16px] font-bold text-black " +
  "shadow-[3px_3px_0_0_#333] transition " +
  "hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0_0_#000]";

const classe = ({ isActive }) =>
  `${base} ${isActive ? "bg-[#FDD35D]" : "bg-white"}`;

// `base` é "/perfil" (meu perfil) ou "/usuarios/:id". O botão de novo log só aparece no meu perfil.
export default function MenuBotoes({ base = "/perfil", onNovoLog }) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-5">
      <nav className="flex flex-wrap gap-3">
        {itens(base).map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={classe}>
            {i.label}
          </NavLink>
        ))}
      </nav>

      {onNovoLog && <BotaoNovoLog onClick={onNovoLog} />}
    </div>
  );
}