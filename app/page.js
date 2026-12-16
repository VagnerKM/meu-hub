'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmt, dataExtenso, saudacao } from '@/lib/dates';
import { useEu } from '@/components/Eu';

// Local do clima (Florianópolis). Troque as coordenadas se quiser outra cidade.
const CIDADE = 'Florianópolis';
const LAT = -27.5954;
const LON = -48.548;

const COR = ['bg-indigo-500', 'bg-pink-500', 'bg-emerald-500', 'bg-amber-500'];
const TODOS_DIAS = [0, 1, 2, 3, 4, 5, 6];
const mod = (a, n) => ((a % n) + n) % n;
const igual = (a, b) =>
    !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const hora = (iso) =>
    new Date(iso).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    });

function climaDe(c) {
    if (c === 0) return ['☀️', 'Céu limpo'];
    if (c === 1) return ['🌤', 'Poucas nuvens'];
    if (c === 2) return ['⛅', 'Parcialmente nublado'];
    if (c === 3) return ['☁️', 'Nublado'];
    if (c === 45 || c === 48) return ['🌫', 'Neblina'];
    if (c >= 51 && c <= 57) return ['🌦', 'Garoa'];
    if (c >= 61 && c <= 67) return ['🌧', 'Chuva'];
    if (c >= 71 && c <= 77) return ['❄️', 'Neve'];
    if (c >= 80 && c <= 82) return ['🌦', 'Pancadas de chuva'];
    if (c >= 95) return ['⛈', 'Tempestade'];
    return ['🌡', 'Tempo variável'];
}

function Cartao({ href, titulo, resumo, children }) {
    return (
        <section className='rounded-2xl border border-line bg-card p-5'>
            <div className='flex items-center justify-between gap-3 mb-2'>
                <Link href={href} className='text-lg font-semibold'>
                    {titulo}
                </Link>
                <span className='text-sm text-muted text-right'>{resumo}</span>
            </div>
            {children}
        </section>
    );
}

function LinhaAcao({ onClick, texto, sub, label }) {
    return (
        <li className='flex items-center gap-3'>
            <button
                onClick={onClick}
                aria-label={label}
                className='grid place-items-center size-7 shrink-0 rounded-full border-2 border-line hover:border-ok'
            />
            <div className='min-w-0'>
                <div className='truncate'>{texto}</div>
                {sub && (
                    <div className='text-xs text-muted truncate'>{sub}</div>
                )}
            </div>
        </li>
    );
}

export default function Home() {
    const { membros, eu, setEu } = useEu();
    const [aba, setAba] = useState('meu');
    const [ref, setRef] = useState(null); // { hoje, dow, weekStr, w }
    const [topo, setTopo] = useState(null);
    const [clima, setClima] = useState(null); // null = carregando, false = indisponível
    const [carregando, setCarregando] = useState(true);
    const [habits, setHabits] = useState([]);
    const [logsHoje, setLogsHoje] = useState(new Set());
    const [pauses, setPauses] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [chores, setChores] = useState([]);
    const [choreLogs, setChoreLogs] = useState([]);
    const [compras, setCompras] = useState(0);
    const [agenda, setAgenda] = useState(null); // null = carregando, false = indisponível
    const [erro, setErro] = useState('');

    useEffect(() => {
        const agora = new Date();
        const hoje = fmt(agora);
        const seg = new Date(
            agora.getFullYear(),
            agora.getMonth(),
            agora.getDate() - ((agora.getDay() + 6) % 7)
        );
        const w = Math.round(
            (Date.UTC(seg.getFullYear(), seg.getMonth(), seg.getDate()) -
                Date.UTC(2024, 0, 1)) /
                (7 * 86400000)
        );
        const weekStr = fmt(seg);
        setRef({ hoje, dow: agora.getDay(), weekStr, w });
        setTopo({ saudacao: saudacao(agora), data: dataExtenso(agora) });

        (async () => {
            const [h, l, p, t, c, cl, sh] = await Promise.all([
                supabase.from('habits').select('id, name, days, owner_id'),
                supabase.from('habit_logs').select('habit_id').eq('day', hoje),
                supabase.from('habit_pauses').select('*'),
                supabase.from('tasks').select('*').eq('done', false),
                supabase.from('chores').select('*'),
                supabase
                    .from('chore_logs')
                    .select('*')
                    .eq('week_start', weekStr),
                supabase
                    .from('shopping_items')
                    .select('id', { count: 'exact', head: true })
                    .eq('done', false),
            ]);
            if (h.error || t.error)
                setErro(
                    'Alguns dados não carregaram. Confira se o SQL da rodada 1 foi executado.'
                );
            setHabits(h.data || []);
            setLogsHoje(new Set((l.data || []).map((x) => x.habit_id)));
            setPauses(p.data || []);
            setTasks(t.data || []);
            setChores(c.data || []);
            setChoreLogs(cl.data || []);
            setCompras(sh.count ?? 0);
            setCarregando(false);
        })();

        (async () => {
            try {
                const de = new Date(
                    agora.getFullYear(),
                    agora.getMonth(),
                    agora.getDate()
                );
                const ate = new Date(
                    de.getFullYear(),
                    de.getMonth(),
                    de.getDate() + 1
                );
                const r = await fetch(
                    `/api/agenda?from=${de.toISOString()}&to=${ate.toISOString()}`
                );
                const j = await r.json();
                if (j.error) throw new Error();
                setAgenda(j);
            } catch {
                setAgenda(false);
            }
        })();

        (async () => {
            try {
                const url =
                    `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}` +
                    `&current=temperature_2m,weather_code` +
                    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
                    `&timezone=auto&forecast_days=1`;
                const r = await fetch(url);
                const j = await r.json();
                setClima({
                    temp: Math.round(j.current.temperature_2m),
                    code: j.current.weather_code,
                    max: Math.round(j.daily.temperature_2m_max[0]),
                    min: Math.round(j.daily.temperature_2m_min[0]),
                    chuva: j.daily.precipitation_probability_max?.[0] ?? null,
                });
            } catch {
                setClima(false);
            }
        })();
    }, []);

    const meuId = eu?.id;
    const meu = aba === 'meu';

    // ---------- hábitos ----------
    const pausadoHoje = (id) =>
        pauses.some(
            (p) =>
                p.habit_id === id &&
                p.start_day <= ref.hoje &&
                (!p.end_day || p.end_day >= ref.hoje)
        );
    const habitsHoje = ref
        ? habits.filter(
              (h) =>
                  (meu ? h.owner_id === meuId : !h.owner_id) &&
                  !pausadoHoje(h.id) &&
                  (h.days && h.days.length ? h.days : TODOS_DIAS).includes(
                      ref.dow
                  )
          )
        : [];
    const habPend = habitsHoje.filter((h) => !logsHoje.has(h.id));
    const habFeitos = habitsHoje.length - habPend.length;
    const habPct = habitsHoje.length
        ? Math.round((habFeitos / habitsHoje.length) * 100)
        : 0;

    // ---------- tarefas ----------
    const tasksAba = ref
        ? tasks
              .filter(
                  (t) =>
                      t.due_date &&
                      t.due_date <= ref.hoje &&
                      (meu ? t.assignee_id === meuId : !t.assignee_id)
              )
              .sort((a, b) => a.due_date.localeCompare(b.due_date))
        : [];

    // ---------- casa ----------
    const respDe = (c) => {
        if (!membros.length || !ref) return null;
        if (!c.rotate)
            return (
                membros.find((m) => m.id === c.fixed_member_id) || membros[0]
            );
        return membros[mod(ref.w + (c.rotation_offset || 0), membros.length)];
    };
    const choresAba = chores
        .filter((c) => !choreLogs.some((l) => l.chore_id === c.id))
        .filter((c) => (meu ? respDe(c)?.id === meuId : true));

    // ---------- agenda ----------
    const fontes = agenda ? agenda.fontes : [];
    const algumDono = fontes.some((f) => f.dono);
    const eventos = agenda
        ? agenda.eventos
              .filter((e) => {
                  if (!meu || !algumDono) return true;
                  return igual(fontes[e.fonte]?.dono, eu?.name);
              })
              .sort(
                  (a, b) =>
                      (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) ||
                      new Date(a.start) - new Date(b.start)
              )
        : [];

    // ---------- ações ----------
    async function marcarHabito(h) {
        setLogsHoje((prev) => new Set(prev).add(h.id));
        const { error } = await supabase
            .from('habit_logs')
            .insert({ habit_id: h.id, day: ref.hoje });
        if (error) {
            setErro('Não foi possível salvar.');
            setLogsHoje((prev) => {
                const n = new Set(prev);
                n.delete(h.id);
                return n;
            });
        }
    }

    async function concluirTask(t) {
        setTasks((prev) => prev.filter((x) => x.id !== t.id));
        const { error } = await supabase
            .from('tasks')
            .update({ done: true, done_at: new Date().toISOString() })
            .eq('id', t.id);
        if (error) {
            setErro('Não foi possível salvar.');
            setTasks((prev) => [...prev, t]);
        }
    }

    async function concluirChore(c) {
        const { data, error } = await supabase
            .from('chore_logs')
            .insert({
                chore_id: c.id,
                week_start: ref.weekStr,
                done_by: respDe(c)?.id || null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível salvar.');
        setChoreLogs((prev) => [...prev, data]);
    }

    const rotuloTask = (t) => {
        if (t.due_date === ref.hoje) return 'Hoje';
        const dias = Math.round(
            (new Date(
                ...ref.hoje.split('-').map((x, i) => (i === 1 ? x - 1 : +x))
            ) -
                new Date(
                    ...t.due_date
                        .split('-')
                        .map((x, i) => (i === 1 ? x - 1 : +x))
                )) /
                86400000
        );
        return `Atrasada há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
    };

    const [emoji, descClima] = clima ? climaDe(clima.code) : ['', ''];

    return (
        <div>
            <p className='text-sm text-muted h-5'>{topo?.data}</p>
            <div className='flex items-end justify-between gap-3 mb-5'>
                <h1 className='text-3xl font-bold'>
                    {topo?.saudacao}
                    {eu ? `, ${eu.name}` : ''}! 👋
                </h1>
                {eu && (
                    <button
                        className='text-xs text-muted shrink-0 pb-1.5'
                        onClick={() => setEu(null)}
                    >
                        👤 trocar
                    </button>
                )}
            </div>

            {clima && (
                <div className='rounded-2xl border border-line bg-card p-5 mb-4 flex items-center gap-4'>
                    <span className='text-5xl leading-none'>{emoji}</span>
                    <div className='min-w-0'>
                        <div className='text-2xl font-bold'>
                            {clima.temp}°{' '}
                            <span className='text-base font-normal text-muted'>
                                {descClima}
                            </span>
                        </div>
                        <div className='text-sm text-muted'>
                            Máx {clima.max}° · Mín {clima.min}°
                            {clima.chuva !== null
                                ? ` · 🌧 ${clima.chuva}%`
                                : ''}{' '}
                            · {CIDADE}
                        </div>
                    </div>
                </div>
            )}

            <div className='grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1 mb-5'>
                {[
                    ['meu', 'Meu dia'],
                    ['nosso', 'Nosso dia'],
                ].map(([k, l]) => (
                    <button
                        key={k}
                        onClick={() => setAba(k)}
                        className={`rounded-lg py-2 text-sm font-medium ${aba === k ? 'bg-card shadow-sm' : 'text-muted'}`}
                    >
                        {l}
                    </button>
                ))}
            </div>

            {erro && (
                <div className='mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger'>
                    {erro}
                </div>
            )}

            <div className='grid gap-3'>
                {/* AGENDA */}
                <Cartao
                    href='/agenda'
                    titulo='📅 Agenda de hoje'
                    resumo={
                        agenda
                            ? eventos.length
                                ? `${eventos.length} ${eventos.length === 1 ? 'compromisso' : 'compromissos'}`
                                : ''
                            : ''
                    }
                >
                    {agenda === null && (
                        <p className='text-muted text-sm'>Carregando...</p>
                    )}
                    {agenda === false && (
                        <p className='text-muted text-sm'>
                            Agenda indisponível
                        </p>
                    )}
                    {agenda && fontes.length === 0 && (
                        <p className='text-muted text-sm'>
                            Toque no título para ver como configurar.
                        </p>
                    )}
                    {agenda && fontes.length > 0 && eventos.length === 0 && (
                        <p className='text-muted text-sm'>
                            Nenhum compromisso hoje
                        </p>
                    )}
                    {eventos.length > 0 && (
                        <ul className='grid gap-2 text-sm'>
                            {eventos.slice(0, 5).map((e) => (
                                <li
                                    key={e.id}
                                    className='flex gap-3 items-center'
                                >
                                    <span className='text-muted w-12 shrink-0'>
                                        {e.allDay ? 'Dia' : hora(e.start)}
                                    </span>
                                    <span
                                        className={`size-2 rounded-full shrink-0 ${COR[e.fonte % COR.length]}`}
                                    />
                                    <span className='truncate'>{e.title}</span>
                                    {!meu && fontes[e.fonte] && (
                                        <span className='text-xs text-muted shrink-0'>
                                            {fontes[e.fonte].nome}
                                        </span>
                                    )}
                                </li>
                            ))}
                            {eventos.length > 5 && (
                                <li className='text-muted'>
                                    + {eventos.length - 5} compromissos
                                </li>
                            )}
                        </ul>
                    )}
                </Cartao>

                {/* HÁBITOS */}
                <Cartao
                    href='/tracker'
                    titulo='✅ Hábitos de hoje'
                    resumo={
                        habitsHoje.length
                            ? `${habFeitos}/${habitsHoje.length}`
                            : ''
                    }
                >
                    {carregando && (
                        <p className='text-muted text-sm'>Carregando...</p>
                    )}
                    {!carregando && habitsHoje.length === 0 && (
                        <p className='text-muted text-sm'>
                            {meu
                                ? 'Nenhum hábito seu para hoje'
                                : 'Nenhum hábito compartilhado para hoje'}
                        </p>
                    )}
                    {habitsHoje.length > 0 && (
                        <>
                            <div className='h-2 rounded-full bg-line overflow-hidden mb-3'>
                                <div
                                    className='h-full bg-ok transition-all'
                                    style={{ width: `${habPct}%` }}
                                />
                            </div>
                            {habPend.length === 0 ? (
                                <p className='text-sm'>Tudo feito hoje 🎉</p>
                            ) : (
                                <ul className='grid gap-2'>
                                    {habPend.map((h) => (
                                        <LinhaAcao
                                            key={h.id}
                                            texto={h.name}
                                            label='Marcar como feito'
                                            onClick={() => marcarHabito(h)}
                                        />
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </Cartao>

                {/* TAREFAS */}
                <Cartao
                    href='/tarefas'
                    titulo='📋 Tarefas que vencem'
                    resumo={tasksAba.length ? `${tasksAba.length}` : ''}
                >
                    {carregando && (
                        <p className='text-muted text-sm'>Carregando...</p>
                    )}
                    {!carregando && tasksAba.length === 0 && (
                        <p className='text-muted text-sm'>
                            Nada vencendo hoje 👌
                        </p>
                    )}
                    {tasksAba.length > 0 && (
                        <ul className='grid gap-2'>
                            {tasksAba.slice(0, 6).map((t) => (
                                <LinhaAcao
                                    key={t.id}
                                    texto={t.title}
                                    sub={rotuloTask(t)}
                                    label='Concluir tarefa'
                                    onClick={() => concluirTask(t)}
                                />
                            ))}
                        </ul>
                    )}
                </Cartao>

                {/* CASA */}
                <Cartao
                    href='/tarefas'
                    titulo='🧹 Casa nesta semana'
                    resumo={
                        choresAba.length
                            ? `${choresAba.length} pendente${choresAba.length === 1 ? '' : 's'}`
                            : ''
                    }
                >
                    {carregando && (
                        <p className='text-muted text-sm'>Carregando...</p>
                    )}
                    {!carregando && choresAba.length === 0 && (
                        <p className='text-muted text-sm'>
                            {meu ? 'Nada seu pendente 🎉' : 'Casa em dia 🎉'}
                        </p>
                    )}
                    {choresAba.length > 0 && (
                        <ul className='grid gap-2'>
                            {choresAba.map((c) => (
                                <LinhaAcao
                                    key={c.id}
                                    texto={`${c.icon} ${c.name}`}
                                    sub={!meu ? respDe(c)?.name : null}
                                    label='Marcar como feita'
                                    onClick={() => concluirChore(c)}
                                />
                            ))}
                        </ul>
                    )}
                </Cartao>

                {/* COMPRAS (só no Nosso dia) */}
                {!meu && (
                    <Link
                        href='/compras'
                        className='rounded-2xl border border-line bg-card p-5 block hover:border-accent'
                    >
                        <div className='flex items-center justify-between'>
                            <span className='text-lg font-semibold'>
                                🛒 Compras
                            </span>
                            <span className='text-muted'>→</span>
                        </div>
                        <p className='text-muted mt-1'>
                            {carregando
                                ? 'Carregando...'
                                : compras === 0
                                  ? 'Nada pendente'
                                  : `${compras} ${compras === 1 ? 'item' : 'itens'} para comprar (todas as listas)`}
                        </p>
                    </Link>
                )}
            </div>
        </div>
    );
}
