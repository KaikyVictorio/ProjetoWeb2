import { useEffect, useState } from "react";
import { api, consulta } from "../api";
import { useAuth } from "../context/AuthContext";
import { Carregando, MensagemErro } from "../components/Estado";
import Paginacao from "../components/Paginacao";

const POR_PAGINA = 15;
const ABAS = [
  ["resumo", "Resumo"],
  ["usuarios", "Usuários"],
  ["obras", "Obras"],
  ["auditoria", "Auditoria"],
];

const data = (iso) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const botao = "rounded border border-black px-2 py-1 font-mono text-xs transition hover:bg-neutral-100 disabled:opacity-40";
const perigo = `${botao} border-red-700 text-red-700 hover:bg-red-50`;

// Carrega uma lista paginada { total, itens }. "carregando" é derivado: o resultado guardado
// só vale para a combinação (filtros, página, versão) que o gerou; recarregar() muda a versão.
function useLista(caminho, filtros, pagina) {
  const [versao, setVersao] = useState(0);
  const [resultado, setResultado] = useState({ chave: "", itens: [], total: 0, erro: "" });
  const chave = JSON.stringify([caminho, filtros, pagina, versao]);

  useEffect(() => {
    let ativo = true;
    const url = `${caminho}${consulta({ ...filtros, limite: POR_PAGINA, offset: (pagina - 1) * POR_PAGINA })}`;
    api
      .get(url)
      .then((r) => ativo && setResultado({ chave, itens: r.itens, total: r.total, erro: "" }))
      .catch((e) => ativo && setResultado({ chave, itens: [], total: 0, erro: e.message }));
    return () => { ativo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return {
    itens: resultado.itens,
    total: resultado.total,
    erro: resultado.chave === chave ? resultado.erro : "",
    carregando: resultado.chave !== chave,
    recarregar: () => setVersao((v) => v + 1),
  };
}

function Busca({ valor, onBuscar, placeholder, children }) {
  const [texto, setTexto] = useState(valor);
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onBuscar(texto.trim()); }}
      className="mb-4 flex flex-wrap items-center gap-2"
    >
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-64 rounded border border-black px-2 py-1 font-mono text-sm"
      />
      <button type="submit" className={botao}>buscar</button>
      {children}
    </form>
  );
}

function Tabela({ colunas, linhas, vazio }) {
  if (linhas.length === 0) return <p className="py-6 font-mono text-sm text-neutral-500">{vazio}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left font-mono text-sm">
        <thead>
          <tr className="border-b-2 border-black">
            {colunas.map((c) => <th key={c} className="px-2 py-2 font-bold">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.map(({ chave, celulas }) => (
            <tr key={chave} className="border-b border-neutral-300">
              {celulas.map((c, i) => <td key={i} className="px-2 py-2 align-top">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Resumo() {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [reenviando, setReenviando] = useState(false);

  async function reenviar() {
    setReenviando(true);
    try {
      const r = await api.post("/admin/limpezas/reenviar");
      setDados((d) => ({ ...d, limpezas: r.limpezas }));
    } catch (e) {
      setErro(e.message);
    } finally {
      setReenviando(false);
    }
  }

  useEffect(() => { api.get("/admin/resumo").then(setDados).catch((e) => setErro(e.message)); }, []);

  if (erro) return <MensagemErro erro={erro} />;
  if (!dados) return <Carregando />;
  const cartoes = [["Usuários", dados.usuarios], ["Admins", dados.admins], ["Obras", dados.obras], ["Logs", dados.logs], ["Listas", dados.listas]];
  return (
    <>
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
      {cartoes.map(([nome, n]) => (
        <div key={nome} className="rounded-lg border border-black bg-yellow-100 p-4 shadow-[2px_2px_0_0_#212121]">
          <dt className="font-mono text-xs uppercase tracking-wider">{nome}</dt>
          <dd className="mt-1 text-3xl font-bold">{n}</dd>
        </div>
      ))}
    </dl>
      {dados.limpezas && (dados.limpezas.pendentes > 0 || dados.limpezas.esgotadas > 0) && (
        <p role="status" className="mt-6 rounded-lg border border-black bg-orange-100 p-4 font-mono text-sm">
          Limpezas entre serviços: {dados.limpezas.pendentes} aguardando reenvio
          {dados.limpezas.esgotadas > 0 && `, ${dados.limpezas.esgotadas} esgotaram as tentativas (verifique se social, favoritos e wishlist estão no ar)`}.
          {dados.limpezas.esgotadas > 0 && (
            <button type="button" onClick={reenviar} disabled={reenviando} className={`${botao} ml-3`}>
              {reenviando ? "reenviando..." : "reenviar agora"}
            </button>
          )}
        </p>
      )}
    </>
  );
}

function Usuarios() {
  const { usuario: eu } = useAuth();
  const [q, setQ] = useState("");
  const [pagina, setPagina] = useState(1);
  const [aviso, setAviso] = useState("");
  const { itens, total, carregando, erro, recarregar } = useLista("/admin/usuarios", { q }, pagina);

  async function agir(fn) {
    setAviso("");
    try { await fn(); recarregar(); } catch (e) { setAviso(e.message); }
  }
  const apagar = (u) =>
    window.confirm(`Apagar a conta de @${u.usuario}? Logs, favoritos, wishlist e seguidores dela serão removidos.`) &&
    agir(() => api.delete(`/admin/usuarios/${u.id}`));
  const mudarPapel = (u) =>
    agir(() => api.patch(`/admin/usuarios/${u.id}/papel`, { papel: u.papel === "admin" ? "usuario" : "admin" }));

  return (
    <>
      <Busca valor={q} onBuscar={(v) => { setQ(v); setPagina(1); }} placeholder="usuário, nome ou e-mail" />
      {aviso && <p role="alert" className="mb-3 font-mono text-sm text-red-700">{aviso}</p>}
      {erro ? <MensagemErro erro={erro} onTentarDeNovo={recarregar} /> : carregando ? <Carregando /> : (
        <Tabela
          vazio="Nenhum usuário encontrado."
          colunas={["#", "Usuário", "E-mail", "Papel", "Logs", "Desde", "Ações"]}
          linhas={itens.map((u) => ({
            chave: u.id,
            celulas: [
              u.id, `@${u.usuario}`, u.email, u.papel, u.logs, data(u.criado_em),
              u.id === eu.id ? <span className="text-neutral-500">você</span> : (
                <span className="flex gap-2">
                  <button type="button" onClick={() => mudarPapel(u)} className={botao}>
                    {u.papel === "admin" ? "rebaixar" : "tornar admin"}
                  </button>
                  <button type="button" onClick={() => apagar(u)} disabled={u.papel === "admin"} title={u.papel === "admin" ? "Rebaixe antes de apagar" : ""} className={perigo}>
                    apagar
                  </button>
                </span>
              ),
            ],
          }))}
        />
      )}
      <Paginacao pagina={pagina} total={Math.ceil(total / POR_PAGINA)} onChange={setPagina} />
    </>
  );
}

function Obras() {
  const [q, setQ] = useState("");
  const [categoria, setCategoria] = useState("");
  const [pagina, setPagina] = useState(1);
  const [aviso, setAviso] = useState("");
  const { itens, total, carregando, erro, recarregar } = useLista("/admin/obras", { q, categoria }, pagina);

  async function apagar(o) {
    if (!window.confirm(`Apagar "${o.titulo}"? Os logs e as marcas de favorito/wishlist dela serão removidos.`)) return;
    setAviso("");
    try { await api.delete(`/admin/obras/${o.id}`); recarregar(); } catch (e) { setAviso(e.message); }
  }

  return (
    <>
      <Busca valor={q} onBuscar={(v) => { setQ(v); setPagina(1); }} placeholder="título da obra">
        <select
          value={categoria}
          onChange={(e) => { setCategoria(e.target.value); setPagina(1); }}
          aria-label="Categoria"
          className="rounded border border-black px-2 py-1 font-mono text-sm"
        >
          <option value="">todas</option>
          <option value="livro">livro</option>
          <option value="serie">série</option>
          <option value="jogo">jogo</option>
        </select>
      </Busca>
      {aviso && <p role="alert" className="mb-3 font-mono text-sm text-red-700">{aviso}</p>}
      {erro ? <MensagemErro erro={erro} onTentarDeNovo={recarregar} /> : carregando ? <Carregando /> : (
        <Tabela
          vazio="Nenhuma obra encontrada."
          colunas={["#", "Título", "Categoria", "Ano", "Criada por", "Logs", "Ações"]}
          linhas={itens.map((o) => ({
            chave: o.id,
            celulas: [
              o.id, o.titulo, o.categoria, o.ano ?? "—", o.criado_por ? `@${o.criado_por}` : "—", o.logs,
              <span className="flex gap-2">
                <a href={`/obras/${o.id}`} className={botao}>ver</a>
                <button type="button" onClick={() => apagar(o)} className={perigo}>apagar</button>
              </span>,
            ],
          }))}
        />
      )}
      <Paginacao pagina={pagina} total={Math.ceil(total / POR_PAGINA)} onChange={setPagina} />
    </>
  );
}

function Auditoria() {
  const [pagina, setPagina] = useState(1);
  const { itens, total, carregando, erro, recarregar } = useLista("/admin/auditoria", {}, pagina);

  if (erro) return <MensagemErro erro={erro} onTentarDeNovo={recarregar} />;
  if (carregando) return <Carregando />;
  return (
    <>
      <Tabela
        vazio="Nenhuma ação registrada ainda."
        colunas={["Quando", "Admin", "Ação", "Alvo", "Detalhe"]}
        linhas={itens.map((a) => ({
          chave: a.id,
          celulas: [data(a.criado_em), `@${a.admin_nome}`, a.acao, `${a.alvo_tipo} #${a.alvo_id}`, a.detalhe],
        }))}
      />
      <Paginacao pagina={pagina} total={Math.ceil(total / POR_PAGINA)} onChange={setPagina} />
    </>
  );
}

export default function Admin() {
  const [aba, setAba] = useState("resumo");
  const Conteudo = { resumo: Resumo, usuarios: Usuarios, obras: Obras, auditoria: Auditoria }[aba];

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">Painel admin</h1>
      <p className="mb-6 font-mono text-sm text-neutral-600">Toda ação aqui fica registrada na aba Auditoria.</p>

      <div role="tablist" className="mb-6 flex gap-2 border-b-2 border-black">
        {ABAS.map(([id, nome]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={`rounded-t-lg border border-b-0 border-black px-4 py-2 font-mono text-sm ${aba === id ? "bg-yellow-300 font-bold" : "bg-white hover:bg-neutral-100"}`}
          >
            {nome}
          </button>
        ))}
      </div>

      <Conteudo key={aba} />
    </section>
  );
}
