"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fmt, dataExtenso, saudacao } from "@/lib/dates";

const hora = (iso) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function Home() {
  const [topo, setTopo] = useState(null);
  const [stats, setStats] = useState(null);
  const [agenda, setAgenda] = useState(null); // null = carregando, false = indisponível

  useEffect(() => {
    const agora = new Date();
    setTopo({ saudacao: saudacao(agora), data: dataExtenso(agora) });

    (async () => {
      const hoje = fmt(agora);
      const [c, h, l] = await Promise.all([
        supabase.from("shopping_items").select("id", { count: "exact", head: true }).eq("done", false),
        supabase.from("habits").select("id, days"),
        supabase.from("habit_logs").select("habit_id").eq("day", hoje),
      ]);
      const doDia = (h.data || []).filter((x) =>
        (x.days && x.days.length ? x.days : [0, 1, 2, 3, 4, 5, 6]).includes(agora.getDay())
      );
      const ids = new Set(doDia.map((x) => x.id));
      const feitos = (l.data || []).filter((x) => ids.has(x.habit_id)).length;
      setStats({ compras: c.count ?? 0, habitos: doDia.length, feitos });
    })();

    (async () => {
      try {
        const de = new Date(agora);
        de.setHours(0, 0, 0, 0);
        const ate = new Date(de);
        ate.setDate(ate.getDate() + 1);
        const r = await fetch(`/api/agenda?from=${de.toISOString()}&to=${ate.toISOString()}`);
        const j = await r.json();
        if (j.error) throw new Error();
        setAgenda(j);
      } catch {
        setAgenda(false);
      }
    })();
  }, []);

  const pct = stats && stats.habitos > 0 ? Math.round((stats.feitos / stats.habitos) * 100) : 0;
  const eventosHoje = agenda ? agenda.eventos : [];

  return (
    <div>
      <p className="text-sm text-muted h-5">{topo?.data}</p>
      <h1 className="text-3xl font-bold mb-6 h-9">{topo?.saudacao}! 👋</h1>

      <div className="grid gap-3">
        <Link href="/agenda" className="rounded-2xl border border-line bg-card p-5 block hover:border-accent">
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold">📅 Agenda de hoje</span>
            <span className="text-muted">→</span>
          </div>
          {agenda === null && <p className="text-muted mt-1">Carregando...</p>}
          {agenda === false && <p className="text-muted mt-1">Agenda indisponível</p>}
          {agenda && agenda.fontes.length === 0 && (
            <p className="text-muted mt-1">Toque para ver como configurar</p>
          )}
          {agenda && agenda.fontes.length > 0 && eventosHoje.length === 0 && (
            <p className="text-muted mt-1">Nenhum compromisso hoje</p>
          )}
          {eventosHoje.length > 0 && (
            <ul className="mt-2 grid gap-1 text-sm">
              {eventosHoje.slice(0, 3).map((e) => (
                <li key={e.id} className="flex gap-2">
                  <span className="text-muted w-12 shrink-0">{e.allDay ? "Dia" : hora(e.start)}</span>
                  <span className="truncate">{e.title}</span>
                </li>
              ))}
              {eventosHoje.length > 3 && (
                <li className="text-muted">+ {eventosHoje.length - 3} compromissos</li>
              )}
            </ul>
          )}
        </Link>

        <Link href="/compras" className="rounded-2xl border border-line bg-card p-5 block hover:border-accent">
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold">🛒 Compras</span>
            <span className="text-muted">→</span>
          </div>
          <p className="text-muted mt-1">
            {!stats
              ? "Carregando..."
              : stats.compras === 0
              ? "Nada pendente"
              : `${stats.compras} ${stats.compras === 1 ? "item" : "itens"} para comprar`}
          </p>
        </Link>

        <Link href="/tracker" className="rounded-2xl border border-line bg-card p-5 block hover:border-accent">
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold">✅ Hábitos de hoje</span>
            <span className="text-muted">→</span>
          </div>
          <p className="text-muted mt-1">
            {!stats
              ? "Carregando..."
              : stats.habitos === 0
              ? "Nenhum hábito para hoje"
              : `${stats.feitos} de ${stats.habitos} feitos`}
          </p>
          {stats && stats.habitos > 0 && (
            <div className="mt-3 h-2 rounded-full bg-line overflow-hidden">
              <div className="h-full bg-ok transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
        </Link>
      </div>
    </div>
  );
}
