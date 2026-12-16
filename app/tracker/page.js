'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmt, ultimosDias, dataExtenso } from '@/lib/dates';
import { useEu } from '@/components/Eu';
import {
    LETRAS,
    NOMES,
    TODOS,
    UTEIS,
    FIM_SEMANA,
    diasDe,
    resumo,
    pausadoEm,
    estadoDia,
    sequenciaAtual,
    melhorSequencia,
    taxa,
} from '@/lib/habitos';

const JANELA = 400; // dias de histórico carregados

// o Supabase devolve no máximo 1000 linhas por consulta, então buscamos em páginas
async function buscarLogs(desde) {
    let todos = [];
    for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
            .from('habit_logs')
            .select('habit_id, day')
            .gte('day', desde)
            .order('day')
            .order('habit_id')
            .range(from, from + 999);
        if (error) return { error };
        todos = todos.concat(data);
        if (data.length < 1000) break;
    }
    return { data: todos };
}

function SeletorDias({ value, onChange }) {
    function alternar(d) {
        const tem = value.includes(d);
        if (tem && value.length === 1) return;
        onChange(
            tem
                ? value.filter((x) => x !== d)
                : [...value, d].sort((a, b) => a - b)
        );
    }
    return (
        <div>
            <div className='flex gap-1.5'>
                {LETRAS.map((l, d) => (
                    <button
                        key={d}
                        type='button'
                        title={NOMES[d]}
                        aria-label={NOMES[d]}
                        aria-pressed={value.includes(d)}
                        onClick={() => alternar(d)}
                        className={`size-9 rounded-full text-sm font-semibold ${
                            value.includes(d)
                                ? 'bg-accent text-on-accent'
                                : 'border border-line text-muted'
                        }`}
                    >
                        {l}
                    </button>
                ))}
            </div>
            <div className='flex gap-3 mt-2 text-xs text-accent'>
                <button type='button' onClick={() => onChange(TODOS)}>
                    Todos
                </button>
                <button type='button' onClick={() => onChange(UTEIS)}>
                    Dias úteis
                </button>
                <button type='button' onClick={() => onChange(FIM_SEMANA)}>
                    Fins de semana
                </button>
            </div>
        </div>
    );
}

export default function Tracker() {
    const [pronto, setPronto] = useState(false);
    const [dias, setDias] = useState([]);
    const [dataTxt, setDataTxt] = useState('');
    const [habits, setHabits] = useState([]);
    const [logs, setLogs] = useState(new Set());
    const [pauses, setPauses] = useState([]);
    const [aba, setAba] = useState('hoje');
    const [nome, setNome] = useState('');
    const [novosDias, setNovosDias] = useState(TODOS);
    const [editando, setEditando] = useState(false);
    const [mes, setMes] = useState(null); // Date do dia 1 do mês exibido
    const [habitoMes, setHabitoMes] = useState('todos');
    const [periodo, setPeriodo] = useState(30);
    const [erro, setErro] = useState('');
    const { membros, eu } = useEu();
    const [novoDono, setNovoDono] = useState(''); // "" = eu, "nosso" = sem dono, ou id
    const [filtro, setFiltro] = useState('todos');
    const donoNovo =
        novoDono === ''
            ? (eu?.id ?? null)
            : novoDono === 'nosso'
              ? null
              : novoDono;

    useEffect(() => {
        const ds = ultimosDias(JANELA);
        const agora = new Date();
        setDias(ds);
        setDataTxt(dataExtenso(agora));
        setMes(new Date(agora.getFullYear(), agora.getMonth(), 1));
        (async () => {
            const [h, p, l] = await Promise.all([
                supabase.from('habits').select('*').order('created_at'),
                supabase.from('habit_pauses').select('*'),
                buscarLogs(fmt(ds[0])),
            ]);
            if (h.error || p.error || l.error) {
                setErro(
                    'Não foi possível carregar tudo. Se acabou de atualizar o app, rode o SQL da rodada 1 no Supabase.'
                );
            }
            setHabits(h.data || []);
            setPauses(p.data || []);
            setLogs(
                new Set((l.data || []).map((x) => `${x.habit_id}|${x.day}`))
            );
            setPronto(true);
        })();
    }, []);

    const strs = dias.map(fmt);
    const hoje = strs[strs.length - 1];
    const dowHoje = dias.length ? dias[dias.length - 1].getDay() : 0;
    const semana = dias.slice(-7);
    const ctx = { logs, pauses, hoje };

    const feitoEm = (id, dia) => logs.has(`${id}|${dia}`);
    const habitsFiltrados = habits.filter((h) =>
        filtro === 'meus'
            ? h.owner_id === eu?.id
            : filtro === 'nossos'
              ? !h.owner_id
              : true
    );
    const pausadosHoje = habitsFiltrados.filter((h) =>
        pausadoEm(h, hoje, pauses)
    );
    const ativos = habitsFiltrados.filter((h) => !pausadoEm(h, hoje, pauses));
    const habitsHoje = ativos.filter((h) => diasDe(h).includes(dowHoje));
    const outros = ativos.filter((h) => !diasDe(h).includes(dowHoje));
    const totalHoje = habitsHoje.filter((h) => feitoEm(h.id, hoje)).length;
    const pct = habitsHoje.length
        ? Math.round((totalHoje / habitsHoje.length) * 100)
        : 0;

    // ---------- ações ----------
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
            ? await supabase
                  .from('habit_logs')
                  .delete()
                  .eq('habit_id', habitId)
                  .eq('day', dia)
            : await supabase
                  .from('habit_logs')
                  .insert({ habit_id: habitId, day: dia });
        if (error) {
            setErro('Não foi possível salvar. Tente de novo.');
            aplicar(tinha);
        }
    }

    async function adicionar() {
        const name = nome.trim();
        if (!name) return;
        setErro('');
        const { data, error } = await supabase
            .from('habits')
            .insert({ name, days: novosDias, owner_id: donoNovo })
            .select()
            .single();
        if (error) return setErro('Não foi possível criar o hábito.');
        setHabits((prev) => [...prev, data]);
        setNome('');
    }

    async function mudarDias(h, days) {
        const antes = h.days;
        setHabits((prev) =>
            prev.map((x) => (x.id === h.id ? { ...x, days } : x))
        );
        const { error } = await supabase
            .from('habits')
            .update({ days })
            .eq('id', h.id);
        if (error) {
            setErro('Não foi possível alterar os dias.');
            setHabits((prev) =>
                prev.map((x) => (x.id === h.id ? { ...x, days: antes } : x))
            );
        }
    }

    async function remover(h) {
        if (!confirm(`Remover "${h.name}" e todo o histórico?`)) return;
        setHabits((prev) => prev.filter((x) => x.id !== h.id));
        await supabase.from('habits').delete().eq('id', h.id);
    }

    async function mudarDono(h, valor) {
        const owner_id = valor === 'nosso' ? null : valor;
        setHabits((prev) =>
            prev.map((x) => (x.id === h.id ? { ...x, owner_id } : x))
        );
        const { error } = await supabase
            .from('habits')
            .update({ owner_id })
            .eq('id', h.id);
        if (error) {
            setErro('Não foi possível alterar o dono.');
            setHabits((prev) =>
                prev.map((x) =>
                    x.id === h.id ? { ...x, owner_id: h.owner_id } : x
                )
            );
        }
    }

    async function pausar(h) {
        const { data, error } = await supabase
            .from('habit_pauses')
            .insert({ habit_id: h.id, start_day: hoje })
            .select()
            .single();
        if (error) return setErro('Não foi possível pausar.');
        setPauses((prev) => [...prev, data]);
    }

    async function retomar(h) {
        const aberta = pauses.find((p) => p.habit_id === h.id && !p.end_day);
        if (!aberta) return;
        const ontem = strs[strs.length - 2];
        if (aberta.start_day > ontem) {
            // pausou e retomou no mesmo dia: apaga a pausa
            setPauses((prev) => prev.filter((p) => p.id !== aberta.id));
            await supabase.from('habit_pauses').delete().eq('id', aberta.id);
        } else {
            setPauses((prev) =>
                prev.map((p) =>
                    p.id === aberta.id ? { ...p, end_day: ontem } : p
                )
            );
            const { error } = await supabase
                .from('habit_pauses')
                .update({ end_day: ontem })
                .eq('id', aberta.id);
            if (error) setErro('Não foi possível retomar.');
        }
    }

    // ---------- aba HOJE ----------
    function renderCartao(h, modo) {
        const days = diasDe(h);
        const feito = feitoEm(h.id, hoje);
        const seq = sequenciaAtual(h, strs, ctx);
        return (
            <div
                key={h.id}
                className={`rounded-2xl border border-line bg-card p-4 ${modo === 'hoje' ? '' : 'opacity-80'}`}
            >
                <div className='flex items-center gap-3'>
                    {modo === 'hoje' ? (
                        <button
                            onClick={() => alternar(h.id, hoje)}
                            aria-label={
                                feito ? 'Desmarcar hoje' : 'Marcar hoje'
                            }
                            className={`grid place-items-center size-10 shrink-0 rounded-full border-2 text-lg ${
                                feito
                                    ? 'bg-ok border-ok text-white'
                                    : 'border-line'
                            }`}
                        >
                            {feito && '✓'}
                        </button>
                    ) : (
                        <span className='grid place-items-center size-10 shrink-0 rounded-full border-2 border-dashed border-line text-muted'>
                            {modo === 'pausado' ? '⏸' : '–'}
                        </span>
                    )}
                    <div className='flex-1 min-w-0'>
                        <div
                            className={`font-medium truncate ${feito ? 'text-muted' : ''}`}
                        >
                            {h.name}
                            <span className='ml-2 text-xs font-normal text-muted'>
                                {h.owner_id
                                    ? `👤 ${membros.find((m) => m.id === h.owner_id)?.name ?? ''}`
                                    : '👥 Nosso'}
                            </span>
                        </div>
                        <div className='text-xs text-muted'>
                            {modo === 'pausado'
                                ? `Pausado · sequência preservada${seq > 0 ? ` (🔥 ${seq})` : ''}`
                                : `${seq > 0 ? `🔥 ${seq} em sequência · ` : ''}${resumo(days)}`}
                        </div>
                    </div>
                    {modo === 'pausado' && (
                        <button
                            className='text-sm text-accent px-2'
                            onClick={() => retomar(h)}
                        >
                            Retomar
                        </button>
                    )}
                </div>

                {editando && (
                    <div className='mt-3'>
                        <div className='flex gap-4 text-sm mb-3'>
                            {modo !== 'pausado' && (
                                <button
                                    className='text-accent'
                                    onClick={() => pausar(h)}
                                >
                                    ⏸ Pausar
                                </button>
                            )}
                            <button
                                className='text-danger'
                                onClick={() => remover(h)}
                            >
                                Remover
                            </button>
                        </div>
                        <select
                            value={h.owner_id || 'nosso'}
                            onChange={(e) => mudarDono(h, e.target.value)}
                            className='mb-3 w-full rounded-lg border border-line bg-page px-2 py-2 text-sm'
                        >
                            <option value='nosso'>👥 Nosso</option>
                            {membros.map((m) => (
                                <option key={m.id} value={m.id}>
                                    👤 {m.name}
                                </option>
                            ))}
                        </select>
                        <SeletorDias
                            value={days}
                            onChange={(d) => mudarDias(h, d)}
                        />
                    </div>
                )}

                <div className='flex justify-between mt-3'>
                    {semana.map((d) => {
                        const dia = fmt(d);
                        const e = estadoDia(h, dia, ctx);
                        const clicavel =
                            e === 'feito' ||
                            e === 'perdido' ||
                            e === 'pendente';
                        const cor =
                            e === 'feito'
                                ? 'bg-ok-soft text-ok'
                                : e === 'perdido'
                                  ? 'text-danger'
                                  : e === 'pausado'
                                    ? 'text-accent'
                                    : e === 'fora' || e === 'antes'
                                      ? 'text-muted/30'
                                      : 'text-muted';
                        const icone =
                            e === 'feito'
                                ? '●'
                                : e === 'perdido'
                                  ? '✕'
                                  : e === 'pausado'
                                    ? '⏸'
                                    : e === 'fora' || e === 'antes'
                                      ? '·'
                                      : '○';
                        return (
                            <button
                                key={dia}
                                disabled={!clicavel}
                                onClick={() => alternar(h.id, dia)}
                                className={`flex flex-col items-center w-10 py-1 rounded-lg text-[11px] ${cor} ${
                                    dia === hoje ? 'ring-2 ring-accent' : ''
                                }`}
                            >
                                <span>{LETRAS[d.getDay()]}</span>
                                <span className='text-sm font-semibold'>
                                    {d.getDate()}
                                </span>
                                <span className='h-3 leading-3'>{icone}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    }

    const abaHoje = (
        <>
            <div className='flex gap-2 mb-4'>
                {[
                    ['todos', 'Todos'],
                    ['meus', 'Meus'],
                    ['nossos', 'Nossos'],
                ].map(([k, l]) => (
                    <button
                        key={k}
                        onClick={() => setFiltro(k)}
                        className={`rounded-full border px-4 py-1.5 text-sm ${
                            filtro === k
                                ? 'border-transparent bg-accent text-on-accent'
                                : 'border-line bg-card'
                        }`}
                    >
                        {l}
                    </button>
                ))}
            </div>
            {habitsHoje.length > 0 && (
                <div className='rounded-2xl border border-line bg-card p-4 mb-4'>
                    <div className='flex justify-between text-sm mb-2'>
                        <span className='font-medium'>
                            {totalHoje === habitsHoje.length
                                ? 'Tudo feito hoje 🎉'
                                : 'Progresso de hoje'}
                        </span>
                        <span className='text-muted'>
                            {totalHoje}/{habitsHoje.length}
                        </span>
                    </div>
                    <div className='h-2 rounded-full bg-line overflow-hidden'>
                        <div
                            className='h-full bg-ok transition-all'
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                </div>
            )}

            <div className='grid gap-3 mb-6'>
                {!pronto && <p className='text-sm text-muted'>Carregando...</p>}
                {habitsHoje.map((h) => renderCartao(h, 'hoje'))}

                {pronto && habits.length > 0 && habitsHoje.length === 0 && (
                    <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                        Nenhum hábito programado para hoje 😌
                    </p>
                )}
                {pronto && habits.length === 0 && (
                    <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                        Nenhum hábito ainda. Crie o primeiro abaixo.
                    </p>
                )}

                {outros.length > 0 && (
                    <>
                        <h2 className='text-sm font-semibold text-muted uppercase tracking-wide mt-3'>
                            Não é hoje
                        </h2>
                        {outros.map((h) => renderCartao(h, 'outro'))}
                    </>
                )}
                {pausadosHoje.length > 0 && (
                    <>
                        <h2 className='text-sm font-semibold text-muted uppercase tracking-wide mt-3'>
                            Pausados
                        </h2>
                        {pausadosHoje.map((h) => renderCartao(h, 'pausado'))}
                    </>
                )}
            </div>

            <div className='rounded-2xl border border-line bg-card p-4'>
                <h2 className='font-semibold mb-3'>Novo hábito</h2>
                <input
                    className='w-full rounded-xl border border-line bg-page px-4 py-3 mb-3'
                    placeholder='Ex: Academia, Estudar inglês...'
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && adicionar()}
                />
                <p className='text-sm text-muted mb-2'>De quem é?</p>
                <select
                    value={novoDono === '' ? (eu?.id ?? 'nosso') : novoDono}
                    onChange={(e) => setNovoDono(e.target.value)}
                    className='w-full rounded-xl border border-line bg-page px-3 py-3 mb-3'
                >
                    <option value='nosso'>👥 Nosso</option>
                    {membros.map((m) => (
                        <option key={m.id} value={m.id}>
                            👤 {m.name}
                        </option>
                    ))}
                </select>
                <SeletorDias value={novosDias} onChange={setNovosDias} />
                <button
                    className='w-full mt-4 rounded-xl bg-accent text-on-accent font-semibold py-3'
                    onClick={adicionar}
                >
                    Criar hábito
                </button>
            </div>
        </>
    );

    // ---------- aba MÊS ----------
    let abaMes = null;
    if (mes) {
        const ano = mes.getFullYear();
        const m = mes.getMonth();
        const nDias = new Date(ano, m + 1, 0).getDate();
        const celulas = [
            ...Array(mes.getDay()).fill(null),
            ...Array.from({ length: nDias }, (_, i) =>
                fmt(new Date(ano, m, i + 1))
            ),
        ];
        const diasDoMes = celulas.filter(Boolean);
        const habitoSel = habits.find((h) => h.id === habitoMes) || null;
        const agora = dias.length ? dias[dias.length - 1] : new Date();
        const noMesAtual =
            ano === agora.getFullYear() && m === agora.getMonth();
        const primeiro = dias.length ? dias[0] : mes;
        const noMesMinimo =
            ano < primeiro.getFullYear() ||
            (ano === primeiro.getFullYear() && m <= primeiro.getMonth());
        const titulo = mes.toLocaleDateString('pt-BR', {
            month: 'long',
            year: 'numeric',
        });

        function resumoMes() {
            const alvo = habitoSel ? [habitoSel] : habits;
            let f = 0;
            let p = 0;
            for (const h of alvo) {
                const t = taxa(h, diasDoMes, ctx);
                f += t.feitos;
                p += t.perdidos;
            }
            const total = f + p;
            return `${f} feitos · ${p} perdidos${total ? ` · ${Math.round((f / total) * 100)}%` : ''}`;
        }

        function celula(dia) {
            if (habitoSel) {
                const e = estadoDia(habitoSel, dia, ctx);
                const cls =
                    e === 'feito'
                        ? 'bg-ok text-white'
                        : e === 'perdido'
                          ? 'bg-danger/15 text-danger'
                          : e === 'pausado'
                            ? 'bg-accent-soft text-accent'
                            : e === 'fora' || e === 'antes'
                              ? 'text-muted/40'
                              : 'border border-line text-muted';
                return {
                    cls,
                    sub: e === 'pausado' ? '⏸' : '',
                    clicavel: ['feito', 'perdido', 'pendente'].includes(e),
                };
            }
            let feitos = 0;
            let total = 0;
            for (const h of habits) {
                const e = estadoDia(h, dia, ctx);
                if (e === 'feito') {
                    feitos++;
                    total++;
                } else if (e === 'perdido' || e === 'pendente') total++;
            }
            let cls = 'border border-line text-muted';
            if (total === 0) cls = 'text-muted/40';
            else if (dia > hoje) cls = 'border border-line text-muted';
            else if (feitos === total) cls = 'bg-ok text-white';
            else if (feitos > 0) cls = 'bg-amber-400/25';
            else if (dia < hoje) cls = 'bg-danger/15 text-danger';
            return {
                cls,
                sub: total > 0 && dia <= hoje ? `${feitos}/${total}` : '',
                clicavel: false,
            };
        }

        abaMes = (
            <>
                <div className='flex items-center justify-between mb-4'>
                    <button
                        disabled={noMesMinimo}
                        onClick={() => setMes(new Date(ano, m - 1, 1))}
                        className='rounded-xl border border-line bg-card px-4 py-2 disabled:opacity-30'
                    >
                        ‹
                    </button>
                    <span className='font-semibold capitalize'>{titulo}</span>
                    <button
                        disabled={noMesAtual}
                        onClick={() => setMes(new Date(ano, m + 1, 1))}
                        className='rounded-xl border border-line bg-card px-4 py-2 disabled:opacity-30'
                    >
                        ›
                    </button>
                </div>

                <div className='flex flex-wrap gap-2 mb-4'>
                    {[{ id: 'todos', name: 'Todos' }, ...habits].map((h) => (
                        <button
                            key={h.id}
                            onClick={() => setHabitoMes(h.id)}
                            className={`rounded-full border px-3 py-1.5 text-sm ${
                                habitoMes === h.id
                                    ? 'border-transparent bg-accent text-on-accent'
                                    : 'border-line bg-card'
                            }`}
                        >
                            {h.name}
                        </button>
                    ))}
                </div>

                <div className='grid grid-cols-7 gap-1.5 mb-1 text-center text-xs text-muted'>
                    {LETRAS.map((l, i) => (
                        <span key={i}>{l}</span>
                    ))}
                </div>
                <div className='grid grid-cols-7 gap-1.5'>
                    {celulas.map((dia, i) => {
                        if (!dia) return <span key={`v${i}`} />;
                        const c = celula(dia);
                        return (
                            <button
                                key={dia}
                                disabled={!c.clicavel}
                                onClick={() => alternar(habitoSel.id, dia)}
                                className={`aspect-square rounded-lg flex flex-col items-center justify-center text-sm font-medium ${c.cls} ${
                                    dia === hoje ? 'ring-2 ring-accent' : ''
                                }`}
                            >
                                <span>{Number(dia.slice(8))}</span>
                                <span className='text-[9px] leading-3 h-3 opacity-80'>
                                    {c.sub}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <p className='mt-4 text-sm text-muted text-center'>
                    {resumoMes()}
                </p>
                <div className='mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted'>
                    <span>
                        <span className='inline-block size-2.5 rounded bg-ok mr-1' />
                        feito
                    </span>
                    <span>
                        <span className='inline-block size-2.5 rounded bg-danger/40 mr-1' />
                        perdido
                    </span>
                    {!habitoSel && (
                        <span>
                            <span className='inline-block size-2.5 rounded bg-amber-400/50 mr-1' />
                            parcial
                        </span>
                    )}
                    {habitoSel && (
                        <span>
                            <span className='inline-block size-2.5 rounded bg-accent-soft mr-1' />
                            pausado
                        </span>
                    )}
                </div>
                {habitoSel && (
                    <p className='mt-2 text-xs text-muted text-center'>
                        Toque em um dia para marcar ou desmarcar.
                    </p>
                )}
            </>
        );
    }

    // ---------- aba ESTATÍSTICAS ----------
    const periodoStrs = strs.slice(-periodo);
    const linhas = habits.map((h) => ({
        h,
        t: taxa(h, periodoStrs, ctx),
        atual: sequenciaAtual(h, strs, ctx),
        melhor: melhorSequencia(h, strs, ctx),
    }));
    const somaF = linhas.reduce((s, l) => s + l.t.feitos, 0);
    const somaT = linhas.reduce((s, l) => s + l.t.total, 0);
    const geral = somaT ? Math.round((somaF / somaT) * 100) : null;
    const melhorGeral = linhas.reduce(
        (a, l) => (l.melhor > (a?.melhor ?? 0) ? l : a),
        null
    );
    const consistente = linhas
        .filter((l) => l.t.total >= 3)
        .sort((a, b) => b.t.pct - a.t.pct || b.t.feitos - a.t.feitos)[0];

    const abaStats = (
        <>
            <div className='flex gap-2 mb-4'>
                {[7, 30, 90].map((n) => (
                    <button
                        key={n}
                        onClick={() => setPeriodo(n)}
                        className={`rounded-full border px-4 py-1.5 text-sm ${
                            periodo === n
                                ? 'border-transparent bg-accent text-on-accent'
                                : 'border-line bg-card'
                        }`}
                    >
                        {n} dias
                    </button>
                ))}
            </div>

            {habits.length === 0 ? (
                <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                    Crie hábitos para ver as estatísticas.
                </p>
            ) : (
                <>
                    <div className='grid gap-3 sm:grid-cols-3 mb-5'>
                        <div className='rounded-2xl border border-line bg-card p-4'>
                            <div className='text-xs text-muted'>
                                Conclusão geral
                            </div>
                            <div className='text-3xl font-bold mt-1'>
                                {geral === null ? '–' : `${geral}%`}
                            </div>
                            <div className='text-xs text-muted mt-1'>
                                últimos {periodo} dias
                            </div>
                        </div>
                        <div className='rounded-2xl border border-line bg-card p-4'>
                            <div className='text-xs text-muted'>
                                Melhor sequência
                            </div>
                            <div className='text-3xl font-bold mt-1'>
                                🔥 {melhorGeral?.melhor ?? 0}
                            </div>
                            <div className='text-xs text-muted mt-1 truncate'>
                                {melhorGeral?.melhor
                                    ? melhorGeral.h.name
                                    : 'ainda sem sequência'}
                            </div>
                        </div>
                        <div className='rounded-2xl border border-line bg-card p-4'>
                            <div className='text-xs text-muted'>
                                Mais consistente
                            </div>
                            <div className='text-lg font-bold mt-1 truncate'>
                                {consistente ? consistente.h.name : '–'}
                            </div>
                            <div className='text-xs text-muted mt-1'>
                                {consistente
                                    ? `${consistente.t.pct}% em ${periodo} dias`
                                    : 'precisa de mais dias de dados'}
                            </div>
                        </div>
                    </div>

                    <div className='grid gap-3'>
                        {linhas.map(({ h, t, atual, melhor }) => (
                            <div
                                key={h.id}
                                className='rounded-2xl border border-line bg-card p-4'
                            >
                                <div className='flex justify-between items-baseline gap-3'>
                                    <span className='font-medium truncate'>
                                        {pausadoEm(h, hoje, pauses) ? '⏸ ' : ''}
                                        {h.name}
                                    </span>
                                    <span className='font-semibold'>
                                        {t.pct === null ? '–' : `${t.pct}%`}
                                    </span>
                                </div>
                                <div className='h-2 rounded-full bg-line overflow-hidden my-2'>
                                    <div
                                        className={`h-full ${t.pct >= 80 ? 'bg-ok' : t.pct >= 50 ? 'bg-amber-400' : 'bg-danger'}`}
                                        style={{ width: `${t.pct ?? 0}%` }}
                                    />
                                </div>
                                <div className='flex justify-between text-xs text-muted'>
                                    <span>
                                        {t.feitos} de {t.total} dias
                                    </span>
                                    <span>
                                        🔥 atual {atual} · melhor {melhor}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </>
    );

    // ---------- tela ----------
    return (
        <div>
            <p className='text-sm text-muted h-5'>{dataTxt}</p>
            <div className='flex items-end justify-between mb-4'>
                <h1 className='text-2xl font-bold'>✅ Hábitos</h1>
                {aba === 'hoje' && habits.length > 0 && (
                    <button
                        className='text-sm text-accent'
                        onClick={() => setEditando(!editando)}
                    >
                        {editando ? 'Concluir' : 'Editar'}
                    </button>
                )}
            </div>

            <div className='grid grid-cols-3 gap-1 rounded-xl bg-line/60 p-1 mb-5'>
                {[
                    ['hoje', 'Hoje'],
                    ['mes', 'Mês'],
                    ['stats', 'Estatísticas'],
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

            {aba === 'hoje' && abaHoje}
            {aba === 'mes' && abaMes}
            {aba === 'stats' && abaStats}
        </div>
    );
}
