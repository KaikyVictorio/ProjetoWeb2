import { NotebookPen } from "lucide-react";

const classeBotaoNovoLog =
  "rounded-xl border border-slate-700 px-4 py-2 font-menu uppercase text-[14px] font-bold text-white tracking-wide " +
  "bg-gray-700 shadow-[2px_1px_0_0_#554769] transition";

export default function BotaoNovoLog({ onClick, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${classeBotaoNovoLog}${className ? ` ${className}` : ""}`}
    >
      <span className="flex items-center gap-2">
        <NotebookPen size={19} strokeWidth={1.8} />
        novo log
      </span>
    </button>
  );
}
