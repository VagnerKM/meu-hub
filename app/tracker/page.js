"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fmt, ultimosDias, dataExtenso } from "@/lib/dates";

const LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const TODOS = [0, 1, 2, 3, 4, 5, 6];
const UTEIS = [1, 2, 3, 4, 5];
const FIM_SEMANA = [0, 6];

const diasDe = (h) => (h.days && h.days.length ? h.days : TODOS);
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function resumo(days) {
  if (igual(days, TODOS)) return "Todos os dias";
  if (igual(days, UTEIS)) return "Dias úteis";
  if (igual(days, FIM_SEMANA)) return "Fins de semana";
  return days.map((d) => CURTOS[d]).join(", ");
}

function SeletorDias({ value, onChange }) {
  function alternar(d) {
    const tem = value.includes(d);
    if (tem && value.length === 1) return; // pelo menos um dia
    onChange(tem ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b));
  }
  return (
    <div>
      <div className="flex gap-1.5">
        {LETRAS.map((l, d) => (
          <button
            key={d}
            type="button"
            title={NOMES[d]}
            aria-label={NOMES[d]}
            aria-pressed={value.includes(d)}
            onClick={() => alternar(d)}
            className={`size-9 rounded-full text-sm font-semibold ${
              value.includes(d) ? "bg-accent text-on-accent" : "border border-line text-muted"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="flex gap-3 mt-2 text-xs text-accent">
        <button type="button" onClick={() => onChange(TODOS)}>Todos</button>
        <button type="button" onClick={() => onChange(UTEIS)}>Dias úteis</button>
        <button type="button" onClick={() => onChange(FIM_SEMANA)}>Fins de semana</button>
      </div>
    </div>
  );
}

export default function Tracker() {
  const [pronto, setPronto] = useState(false);
  const [dias, setDias] = useState([]); // últimos 60 dias (Date[])
  const [dataTxt, setDataTxt] = useState("");
  const [habits, setHabits] = useState([]);
  const [logs, setLogs] = useState(new Set()); // "habitId|YYYY-MM-DD"
  const [nome, setNome] = useState("");
  const [novosDias, setNovosDias] = useState(TODOS);
  const [editando, setEditando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const ds = ultimosDias(60);
    setDias(ds);
    setDataTxt(dataExtenso(new Date()));
    (async () => {
      const [h, l] = await Promise.all([
        supabase.from("habits").select("*").order("created_at"),
        supabase.from("habit_logs").select("*").gte("day", fmt(ds[0])),
      ]);
      if (h.error || l.error) {
        setErro(
          "Não foi possível carregar os dados. Se acabou de atualizar o app, rode o SQL parte4-dias.sql no Supabase."
        );
      }
      setHabits(h.data || []);
      setLogs(new Set((l.data || []).map((x) => `${x.habit_id}|${x.day}`)));
      setPronto(true);
    })();
  }, []);

  const strs = dias.map(fmt);
  const hoje = strs[strs.length - 1];
  const dowHoje = dias.length ? dias[dias.length - 1].getDay() : 0;
  const semana = dias.slice(-7);

  const feitoEm = (id, dia) => logs.has(`${id}|${dia}`);
  const habitsHoje = habits.filter((h) => diasDe(h).includes(dowHoje));
  const outros = habits.filter((h) => !diasDe(h).includes(dowHoje));
  const totalHoje = habitsHoje.filter((h) => feitoEm(h.id, hoje)).length;
  const pct = habitsHoje.length ? Math.round((totalHoje / habitsHoje.length) * 100) : 0;

  // Sequência: conta só os dias agendados; dias fora da programação não quebram.
  // Hoje pendente também não quebra.
  function sequencia(h) {
    const agendados = diasDe(h);
    let n = 0;
    for (let i = strs.length - 1; i >= 0; i--) {
      const agendado = agendados.includes(dias[i].getDay());
      const feito = feitoEm(h.id, strs[i]);
      if (!agendado && !feito) continue;
      if (feito) {
        n++;
        continue;
      }
      if (i === strs.length - 1) continue;
      break;
    }
    return n;
  }

  async function alternar(habitId, dia) {
    const chave = `${habitId}|${dia}`;
    const tinha = logs.has(chave);
    const aplicar = (marcar) =>
      setLogs((prev) => {
        const n = new Set(prev);
        marcar ? n.add(chave) : n.delete(chave);
        return n;
      });

    aplicar(!tinha);
    const { error } = tinha
      ? await supabase.from("habit_logs").delete().eq("habit_id", habitId).eq("day", dia)
      : await supabase.from("habit_logs").insert({ habit_id: habitId, day: dia });
    if (error) {
      setErro("Não foi possível salvar. Tente de novo.");
      aplicar(tinha);
    }
  }

  async function adicionar() {
    const name = nome.trim();
    if (!name) return;
    setErro("");
    const { data, error } = await supabase
      .from("habits")
      .insert({ name, days: novosDias })
      .select()
      .single();
    if (error) return setErro("Não foi possível criar o hábito.");
    setHabits((prev) => [...prev, data]);
    setNome("");
  }

  async function mudarDias(h, days) {
    const antes = h.days;
    setHabits((prev) => prev.map((x) => (x.id === h.id ? { ...x, days } : x)));
    const { error } = await supabase.from("habits").update({ days }).eq("id", h.id);
    if (error) {
      setErro("Não foi possível alterar os dias.");
      setHabits((prev) => prev.map((x) => (x.id === h.id ? { ...x, days: antes } : x)));
    }
  }

  async function remover(h) {
    if (!confirm(`Remover "${h.name}" e todo o histórico?`)) return;
    setHabits((prev) => prev.filter((x) => x.id !== h.id));
    await supabase.from("habits").delete().eq("id", h.id);
  }

  function Cartao({ h, hojeAgendado }) {
    const days = diasDe(h);
    const feito = feitoEm(h.id, hoje);
    const seq = sequencia(h);
    return (
      <div className={`rounded-2xl border border-line bg-card p-4 ${hojeAgendado ? "" : "opacity-80"}`}>
        <div className="flex items-center gap-3">
          {hojeAgendado ? (
            <button
              onClick={() => alternar(h.id, hoje)}
              aria-label={feito ? "Desmarcar hoje" : "Marcar hoje"}
              className={`grid place-items-center size-10 shrink-0 rounded-full border-2 text-lg ${
                feito ? "bg-ok border-ok text-white" : "border-line"
              }`}
            >
              {feito && "✓"}
            </button>
          ) : (
            <span className="grid place-items-center size-10 shrink-0 rounded-full border-2 border-dashed border-line text-muted">
              –
            </span>
          )}
          <div className="flex-1 min-w-0">
            <div className={`font-medium truncate ${feito ? "text-muted" : ""}`}>{h.name}</div>
            <div className="text-xs text-muted">
              {seq > 0 ? `🔥 ${seq} em sequência · ` : ""}
              {resumo(days)}
            </div>
          </div>
          {editando && (
            <button className="text-danger text-sm px-2" onClick={() => remover(h)}>
              Remover
            </button>
          )}
        </div>

        {editando && (
          <div className="mt-3">
            <SeletorDias value={days} onChange={(d) => mudarDias(h, d)} />
          </div>
        )}

        <div className="flex justify-between mt-3">
          {semana.map((d, i) => {
            const dia = fmt(d);
            const agendado = days.includes(d.getDay());
            const ok = feitoEm(h.id, dia);
            const bloqueado = !agendado && !ok;
            return (
              <button
                key={dia}
                disabled={bloqueado}
                onClick={() => alternar(h.id, dia)}
                className={`flex flex-col items-center w-10 py-1 rounded-lg text-[11px] ${
                  ok ? "bg-ok-soft text-ok" : agendado ? "text-muted" : "text-muted/30"
                } ${dia === hoje ? "ring-2 ring-accent" : ""}`}
              >
                <span>{LETRAS[d.getDay()]}</span>
                <span className="text-sm font-semibold">{d.getDate()}</span>
                <span className="h-3 leading-3">{ok ? "●" : agendado ? "○" : "·"}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-muted h-5">{dataTxt}</p>
      <div className="flex items-end justify-between mb-4">
        <h1 className="text-2xl font-bold">✅ Hábitos</h1>
        {habits.length > 0 && (
          <button className="text-sm text-accent" onClick={() => setEditando(!editando)}>
            {editando ? "Concluir" : "Editar"}
          </button>
        )}
      </div>

      {erro && (
        <div className="mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger">
          {erro}
        </div>
      )}

      {habitsHoje.length > 0 && (
        <div className="rounded-2xl border border-line bg-card p-4 mb-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium">
              {totalHoje === habitsHoje.length ? "Tudo feito hoje 🎉" : "Progresso de hoje"}
            </span>
            <span className="text-muted">
              {totalHoje}/{habitsHoje.length}
            </span>
          </div>
          <div className="h-2 rounded-full bg-line overflow-hidden">
            <div className="h-full bg-ok transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      <div className="grid gap-3 mb-6">
        {!pronto && <p className="text-sm text-muted">Carregando...</p>}

        {habitsHoje.map((h) => (
          <Cartao key={h.id} h={h} hojeAgendado />
        ))}

        {pronto && habits.length > 0 && habitsHoje.length === 0 && (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
            Nenhum hábito programado para hoje 😌
          </p>
        )}

        {pronto && habits.length === 0 && (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
            Nenhum hábito ainda. Crie o primeiro abaixo.
          </p>
        )}

        {outros.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mt-3">
              Não é hoje
            </h2>
            {outros.map((h) => (
              <Cartao key={h.id} h={h} hojeAgendado={false} />
            ))}
          </>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h2 className="font-semibold mb-3">Novo hábito</h2>
        <input
          className="w-full rounded-xl border border-line bg-page px-4 py-3 mb-3"
          placeholder="Ex: Academia, Estudar inglês..."
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && adicionar()}
        />
        <p className="text-sm text-muted mb-2">Em quais dias?</p>
        <SeletorDias value={novosDias} onChange={setNovosDias} />
        <button
          className="w-full mt-4 rounded-xl bg-accent text-on-accent font-semibold py-3"
          onClick={adicionar}
        >
          Criar hábito
        </button>
      </div>
    </div>
  );
}
