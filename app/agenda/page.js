"use client";
import { useEffect, useState } from "react";
import { fmt } from "@/lib/dates";

const COR = ["bg-indigo-500", "bg-pink-500", "bg-emerald-500", "bg-amber-500"];
const DIAS_VISTOS = 7;

const hora = (iso) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// primeiro e último dia (YYYY-MM-DD) que o evento ocupa; fim de dia inteiro é exclusivo
function intervalo(e) {
  const s = new Date(e.start);
  const f = new Date(e.end);
  return [fmt(s), fmt(new Date(Math.max(+s, +f - 1)))];
}

export default function Agenda() {
  const [inicio, setInicio] = useState(null); // Date (00:00 do primeiro dia visto)
  const [hoje, setHoje] = useState("");
  const [dados, setDados] = useState(null);
  const [ocultos, setOcultos] = useState(new Set());
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setHoje(fmt(d));
    setInicio(d);
  }, []);

  useEffect(() => {
    if (!inicio) return;
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + DIAS_VISTOS);
    setCarregando(true);
    setErro("");
    fetch(`/api/agenda?from=${inicio.toISOString()}&to=${fim.toISOString()}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.error) throw new Error(j.error);
        setDados(j);
      })
      .catch(() => setErro("Não foi possível carregar a agenda."))
      .finally(() => setCarregando(false));
  }, [inicio]);

  function mover(dias) {
    const d = new Date(inicio);
    d.setDate(d.getDate() + dias);
    setInicio(d);
  }

  function irParaHoje() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setInicio(d);
  }

  function alternarFonte(i) {
    setOcultos((prev) => {
      const n = new Set(prev);
      n.has(i) ? n.delete(i) : n.add(i);
      return n;
    });
  }

  const lista = inicio
    ? Array.from({ length: DIAS_VISTOS }, (_, i) => {
        const d = new Date(inicio);
        d.setDate(d.getDate() + i);
        return d;
      })
    : [];

  const eventosVisiveis = (dados?.eventos || []).filter((e) => !ocultos.has(e.fonte));

  function doDia(dia) {
    return eventosVisiveis
      .filter((e) => {
        const [a, b] = intervalo(e);
        return a <= dia && dia <= b;
      })
      .sort((x, y) => (y.allDay ? 1 : 0) - (x.allDay ? 1 : 0) || new Date(x.start) - new Date(y.start));
  }

  const rotulo = (d) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  const semFontes = dados && dados.fontes.length === 0;

  return (
    <div>
      <div className="flex items-end justify-between mb-4">
        <h1 className="text-2xl font-bold">📅 Agenda</h1>
        {inicio && (
          <span className="text-sm text-muted">
            {rotulo(inicio)} – {rotulo(lista[lista.length - 1])}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => mover(-DIAS_VISTOS)} className="rounded-xl border border-line bg-card px-4 py-2">
          ‹
        </button>
        <button onClick={irParaHoje} className="rounded-xl border border-line bg-card px-4 py-2 text-sm">
          Hoje
        </button>
        <button onClick={() => mover(DIAS_VISTOS)} className="rounded-xl border border-line bg-card px-4 py-2">
          ›
        </button>
      </div>

      {dados && dados.fontes.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {dados.fontes.map((f) => (
            <button
              key={f.idx}
              onClick={() => alternarFonte(f.idx)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                ocultos.has(f.idx) ? "border-line text-muted opacity-60" : "border-line bg-card"
              }`}
            >
              <span className={`size-2.5 rounded-full ${COR[f.idx % COR.length]}`} />
              {f.nome}
              {f.erro && <span className="text-danger">⚠</span>}
            </button>
          ))}
        </div>
      )}

      {erro && (
        <div className="mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger">
          {erro}
        </div>
      )}

      {semFontes && (
        <div className="rounded-2xl border border-dashed border-line p-5 text-sm">
          <p className="font-semibold mb-2">Nenhuma agenda configurada ainda</p>
          <p className="text-muted">
            Adicione os links iCal no arquivo <code>.env.local</code> (veja o LEIA-ME da parte 3) e
            reinicie o servidor.
          </p>
        </div>
      )}

      {dados?.fontes.some((f) => f.erro) && (
        <p className="mb-4 text-sm text-danger">
          ⚠ Alguma agenda não pôde ser lida. Confira o link no .env.local.
        </p>
      )}

      <div className="grid gap-4">
        {lista.map((d) => {
          const dia = fmt(d);
          const evs = doDia(dia);
          const ehHoje = dia === hoje;
          return (
            <section key={dia}>
              <h2 className={`text-sm font-semibold mb-2 ${ehHoje ? "text-accent" : "text-muted"}`}>
                {ehHoje ? "Hoje · " : ""}
                {d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" })}
              </h2>
              {evs.length === 0 ? (
                <p className="text-sm text-muted/70 pl-1">{carregando ? "…" : "Sem compromissos"}</p>
              ) : (
                <ul className="grid gap-2">
                  {evs.map((e) => {
                    const [primeiro] = intervalo(e);
                    return (
                      <li
                        key={e.id + dia}
                        className="flex gap-3 rounded-xl border border-line bg-card p-3"
                      >
                        <span className={`w-1 rounded-full shrink-0 ${COR[e.fonte % COR.length]}`} />
                        <div className="min-w-0">
                          <div className="font-medium">{e.title}</div>
                          <div className="text-sm text-muted">
                            {e.allDay
                              ? "Dia todo"
                              : primeiro === dia
                              ? `${hora(e.start)} – ${hora(e.end)}`
                              : "Continua"}
                            {e.location ? ` · ${e.location}` : ""}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
