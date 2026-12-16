'use client';
import { useEffect, useState } from 'react';
import { fmt } from '@/lib/dates';

const COR = ['bg-indigo-500', 'bg-pink-500', 'bg-emerald-500', 'bg-amber-500'];
const DIAS_VISTOS = 7;
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

const hora = (iso) =>
    new Date(iso).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    });

const somar = (d, n) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
};

const paraData = (s) => {
    const [a, m, d] = s.split('-').map(Number);
    return new Date(a, m - 1, d);
};

// primeiro e último dia (YYYY-MM-DD) que o evento ocupa; fim de dia inteiro é exclusivo
function intervalo(e) {
    const s = new Date(e.start);
    const f = new Date(e.end);
    return [fmt(s), fmt(new Date(Math.max(+s, +f - 1)))];
}

// células do calendário do mês (semanas completas, começando no domingo)
function gradeDoMes(mes) {
    const ano = mes.getFullYear();
    const m = mes.getMonth();
    const offset = mes.getDay();
    const n = new Date(ano, m + 1, 0).getDate();
    const total = Math.ceil((offset + n) / 7) * 7;
    return Array.from(
        { length: total },
        (_, i) => new Date(ano, m, 1 - offset + i)
    );
}

export default function Agenda() {
    const [modo, setModo] = useState('mes'); // "semana" | "mes"
    const [inicio, setInicio] = useState(null); // início da visão semanal
    const [mes, setMes] = useState(null); // dia 1 do mês exibido
    const [hoje, setHoje] = useState('');
    const [sel, setSel] = useState(''); // dia selecionado na visão mensal
    const [dados, setDados] = useState(null);
    const [ocultos, setOcultos] = useState(new Set());
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useEffect(() => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        setHoje(fmt(d));
        setSel(fmt(d));
        setInicio(d);
        setMes(new Date(d.getFullYear(), d.getMonth(), 1));
        try {
            const salvo = localStorage.getItem('hub:agenda-modo');
            if (salvo === 'mes' || salvo === 'semana') setModo(salvo);
        } catch {}
    }, []);

    function trocarModo(m) {
        setModo(m);
        try {
            localStorage.setItem('hub:agenda-modo', m);
        } catch {}
    }

    // busca os eventos do período que está na tela
    useEffect(() => {
        let de;
        let ate;
        if (modo === 'semana') {
            if (!inicio) return;
            de = inicio;
            ate = somar(inicio, DIAS_VISTOS);
        } else {
            if (!mes) return;
            const g = gradeDoMes(mes);
            de = g[0];
            ate = somar(g[g.length - 1], 1);
        }
        let cancelado = false;
        setCarregando(true);
        setErro('');
        fetch(`/api/agenda?from=${de.toISOString()}&to=${ate.toISOString()}`)
            .then((r) => r.json())
            .then((j) => {
                if (j.error) throw new Error(j.error);
                if (!cancelado) setDados(j);
            })
            .catch(() => {
                if (!cancelado) setErro('Não foi possível carregar a agenda.');
            })
            .finally(() => {
                if (!cancelado) setCarregando(false);
            });
        return () => {
            cancelado = true;
        };
    }, [modo, inicio, mes]);

    // ---------- navegação ----------
    function moverSemana(dias) {
        setInicio(somar(inicio, dias));
    }

    function moverMes(n) {
        const novo = new Date(mes.getFullYear(), mes.getMonth() + n, 1);
        setMes(novo);
        const h = paraData(hoje);
        const mesmoMes =
            novo.getFullYear() === h.getFullYear() &&
            novo.getMonth() === h.getMonth();
        setSel(mesmoMes ? hoje : fmt(novo));
    }

    function irParaHoje() {
        const d = paraData(hoje);
        setInicio(d);
        setMes(new Date(d.getFullYear(), d.getMonth(), 1));
        setSel(hoje);
    }

    function alternarFonte(i) {
        setOcultos((prev) => {
            const n = new Set(prev);
            n.has(i) ? n.delete(i) : n.add(i);
            return n;
        });
    }

    // ---------- eventos por dia ----------
    const eventosVisiveis = (dados?.eventos || []).filter(
        (e) => !ocultos.has(e.fonte)
    );

    function doDia(dia) {
        return eventosVisiveis
            .filter((e) => {
                const [a, b] = intervalo(e);
                return a <= dia && dia <= b;
            })
            .sort(
                (x, y) =>
                    (y.allDay ? 1 : 0) - (x.allDay ? 1 : 0) ||
                    new Date(x.start) - new Date(y.start)
            );
    }

    function renderEvento(e, dia) {
        const [primeiro] = intervalo(e);
        return (
            <li
                key={e.id + dia}
                className='flex gap-3 rounded-xl border border-line bg-card p-3'
            >
                <span
                    className={`w-1 rounded-full shrink-0 ${COR[e.fonte % COR.length]}`}
                />
                <div className='min-w-0'>
                    <div className='font-medium'>{e.title}</div>
                    <div className='text-sm text-muted'>
                        {e.allDay
                            ? 'Dia todo'
                            : primeiro === dia
                              ? `${hora(e.start)} – ${hora(e.end)}`
                              : 'Continua'}
                        {e.location ? ` · ${e.location}` : ''}
                    </div>
                </div>
            </li>
        );
    }

    const rotulo = (d) =>
        d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
    const semFontes = dados && dados.fontes.length === 0;

    const listaSemana = inicio
        ? Array.from({ length: DIAS_VISTOS }, (_, i) => somar(inicio, i))
        : [];
    const grade = mes ? gradeDoMes(mes) : [];
    const tituloMes = mes
        ? mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
        : '';

    const dataSel = sel ? paraData(sel) : null;
    const eventosSel = sel ? doDia(sel) : [];

    return (
        <div>
            <div className='flex items-end justify-between mb-4'>
                <h1 className='text-2xl font-bold'>📅 Agenda</h1>
                <span className='text-sm text-muted capitalize'>
                    {modo === 'semana' && inicio
                        ? `${rotulo(inicio)} – ${rotulo(listaSemana[listaSemana.length - 1])}`
                        : tituloMes}
                </span>
            </div>

            <div className='grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1 mb-4'>
                {[
                    ['mes', 'Mês'],
                    ['semana', 'Semana'],
                ].map(([k, l]) => (
                    <button
                        key={k}
                        onClick={() => trocarModo(k)}
                        className={`rounded-lg py-2 text-sm font-medium ${modo === k ? 'bg-card shadow-sm' : 'text-muted'}`}
                    >
                        {l}
                    </button>
                ))}
            </div>

            <div className='flex items-center gap-2 mb-4'>
                <button
                    onClick={() =>
                        modo === 'semana'
                            ? moverSemana(-DIAS_VISTOS)
                            : moverMes(-1)
                    }
                    className='rounded-xl border border-line bg-card px-4 py-2'
                    aria-label='Anterior'
                >
                    ‹
                </button>
                <button
                    onClick={irParaHoje}
                    className='rounded-xl border border-line bg-card px-4 py-2 text-sm'
                >
                    Hoje
                </button>
                <button
                    onClick={() =>
                        modo === 'semana'
                            ? moverSemana(DIAS_VISTOS)
                            : moverMes(1)
                    }
                    className='rounded-xl border border-line bg-card px-4 py-2'
                    aria-label='Próximo'
                >
                    ›
                </button>
                {carregando && (
                    <span className='text-xs text-muted ml-1'>carregando…</span>
                )}
            </div>

            {dados && dados.fontes.length > 0 && (
                <div className='flex flex-wrap gap-2 mb-5'>
                    {dados.fontes.map((f) => (
                        <button
                            key={f.idx}
                            onClick={() => alternarFonte(f.idx)}
                            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                                ocultos.has(f.idx)
                                    ? 'border-line text-muted opacity-60'
                                    : 'border-line bg-card'
                            }`}
                        >
                            <span
                                className={`size-2.5 rounded-full ${COR[f.idx % COR.length]}`}
                            />
                            {f.nome}
                            {f.erro && <span className='text-danger'>⚠</span>}
                        </button>
                    ))}
                </div>
            )}

            {erro && (
                <div className='mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger'>
                    {erro}
                </div>
            )}

            {semFontes && (
                <div className='rounded-2xl border border-dashed border-line p-5 text-sm mb-4'>
                    <p className='font-semibold mb-2'>
                        Nenhuma agenda configurada ainda
                    </p>
                    <p className='text-muted'>
                        Adicione os links iCal no arquivo{' '}
                        <code>.env.local</code> e reinicie o servidor.
                    </p>
                </div>
            )}

            {dados?.fontes.some((f) => f.erro) && (
                <p className='mb-4 text-sm text-danger'>
                    ⚠ Alguma agenda não pôde ser lida. Confira o link no
                    .env.local.
                </p>
            )}

            {/* ================= SEMANA ================= */}
            {modo === 'semana' && (
                <div className='grid gap-4'>
                    {listaSemana.map((d) => {
                        const dia = fmt(d);
                        const evs = doDia(dia);
                        const ehHoje = dia === hoje;
                        return (
                            <section key={dia}>
                                <h2
                                    className={`text-sm font-semibold mb-2 ${ehHoje ? 'text-accent' : 'text-muted'}`}
                                >
                                    {ehHoje ? 'Hoje · ' : ''}
                                    {d.toLocaleDateString('pt-BR', {
                                        weekday: 'long',
                                        day: 'numeric',
                                        month: 'short',
                                    })}
                                </h2>
                                {evs.length === 0 ? (
                                    <p className='text-sm text-muted/70 pl-1'>
                                        {carregando ? '…' : 'Sem compromissos'}
                                    </p>
                                ) : (
                                    <ul className='grid gap-2'>
                                        {evs.map((e) => renderEvento(e, dia))}
                                    </ul>
                                )}
                            </section>
                        );
                    })}
                </div>
            )}

            {/* ================= MÊS ================= */}
            {modo === 'mes' && mes && (
                <>
                    <div className='grid grid-cols-7 gap-1.5 mb-1.5 text-center text-xs text-muted'>
                        {LETRAS.map((l, i) => (
                            <span key={i}>{l}</span>
                        ))}
                    </div>
                    <div className='grid grid-cols-7 gap-1.5'>
                        {grade.map((d) => {
                            const dia = fmt(d);
                            const doMes = d.getMonth() === mes.getMonth();
                            const evs = doDia(dia);
                            const selecionado = dia === sel;
                            return (
                                <button
                                    key={dia}
                                    onClick={() => setSel(dia)}
                                    className={`min-h-16 md:min-h-24 rounded-lg border p-1.5 text-left flex flex-col min-w-0 ${
                                        doMes ? '' : 'opacity-40'
                                    } ${selecionado ? 'border-accent bg-accent-soft' : 'border-line bg-card'} ${
                                        dia === hoje ? 'ring-2 ring-accent' : ''
                                    }`}
                                >
                                    <span
                                        className={`text-sm font-medium ${dia === hoje ? 'text-accent' : ''}`}
                                    >
                                        {d.getDate()}
                                    </span>

                                    {/* celular: bolinhas coloridas */}
                                    <span className='md:hidden mt-auto flex flex-wrap items-center gap-0.5'>
                                        {evs.slice(0, 4).map((e) => (
                                            <span
                                                key={e.id}
                                                className={`size-1.5 rounded-full ${COR[e.fonte % COR.length]}`}
                                            />
                                        ))}
                                        {evs.length > 4 && (
                                            <span className='text-[9px] leading-none text-muted'>
                                                +{evs.length - 4}
                                            </span>
                                        )}
                                    </span>

                                    {/* computador: títulos */}
                                    <span className='hidden md:flex flex-col gap-0.5 mt-1 min-w-0'>
                                        {evs.slice(0, 2).map((e) => (
                                            <span
                                                key={e.id}
                                                className='flex items-center gap-1 text-[11px] min-w-0'
                                            >
                                                <span
                                                    className={`size-1.5 rounded-full shrink-0 ${COR[e.fonte % COR.length]}`}
                                                />
                                                <span className='truncate'>
                                                    {e.title}
                                                </span>
                                            </span>
                                        ))}
                                        {evs.length > 2 && (
                                            <span className='text-[10px] text-muted'>
                                                +{evs.length - 2} mais
                                            </span>
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {dataSel && (
                        <section className='mt-6'>
                            <h2
                                className={`text-sm font-semibold mb-2 ${sel === hoje ? 'text-accent' : 'text-muted'}`}
                            >
                                {sel === hoje ? 'Hoje · ' : ''}
                                {dataSel.toLocaleDateString('pt-BR', {
                                    weekday: 'long',
                                    day: 'numeric',
                                    month: 'long',
                                })}
                            </h2>
                            {eventosSel.length === 0 ? (
                                <p className='text-sm text-muted/70 pl-1'>
                                    {carregando ? '…' : 'Sem compromissos'}
                                </p>
                            ) : (
                                <ul className='grid gap-2'>
                                    {eventosSel.map((e) =>
                                        renderEvento(e, sel)
                                    )}
                                </ul>
                            )}
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
