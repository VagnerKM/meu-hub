'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/dates';

const mod = (a, n) => ((a % n) + n) % n;
const paraData = (s) => {
    const [a, m, d] = s.split('-').map(Number);
    return new Date(a, m - 1, d);
};
const somar = (d, n) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
};
const segundaDe = (d) => somar(d, -((d.getDay() + 6) % 7));
// nº da semana desde uma segunda-feira fixa (2024-01-01): base do rodízio
const indiceSemana = (seg) =>
    Math.round(
        (Date.UTC(seg.getFullYear(), seg.getMonth(), seg.getDate()) -
            Date.UTC(2024, 0, 1)) /
            (7 * 86400000)
    );
const curto = (d) =>
    d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });

function rotuloData(due, hoje) {
    if (!due || !hoje) return '';
    const diff = Math.round((paraData(due) - paraData(hoje)) / 86400000);
    if (diff === 0) return 'Hoje';
    if (diff === 1) return 'Amanhã';
    if (diff === -1) return 'Ontem';
    if (diff < 0) return `Atrasada há ${-diff} dias`;
    return paraData(due).toLocaleDateString('pt-BR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

export default function Tarefas() {
    const [aba, setAba] = useState('pontuais');
    const [hoje, setHoje] = useState('');
    const [segHoje, setSegHoje] = useState(null);
    const [membros, setMembros] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [chores, setChores] = useState([]);
    const [logs, setLogs] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [editando, setEditando] = useState(false);
    // pontuais
    const [titulo, setTitulo] = useState('');
    const [dataNova, setDataNova] = useState('');
    const [resp, setResp] = useState('');
    // casa
    const [off, setOff] = useState(0);
    const [nomeChore, setNomeChore] = useState('');
    const [iconeChore, setIconeChore] = useState('🧹');
    const [fixoChore, setFixoChore] = useState('rodizio');
    const [ajustes, setAjustes] = useState(false);

    useEffect(() => {
        const agora = new Date();
        const seg = segundaDe(agora);
        setHoje(fmt(agora));
        setSegHoje(seg);
        (async () => {
            const [m, t, c, l] = await Promise.all([
                supabase
                    .from('household_members')
                    .select('*')
                    .order('position'),
                supabase.from('tasks').select('*').order('created_at'),
                supabase.from('chores').select('*').order('created_at'),
                supabase
                    .from('chore_logs')
                    .select('*')
                    .gte('week_start', fmt(somar(seg, -56))),
            ]);
            if (m.error || t.error || c.error || l.error) {
                setErro(
                    'Não foi possível carregar. Se acabou de atualizar o app, rode o SQL da rodada 3 no Supabase.'
                );
            }
            setMembros(m.data || []);
            setTasks(t.data || []);
            setChores(c.data || []);
            setLogs(l.data || []);
            setCarregando(false);
        })();
    }, []);

    const nomeDe = (id) => membros.find((m) => m.id === id)?.name;

    // =============== PONTUAIS ===============
    async function adicionarTask() {
        const t = titulo.trim();
        if (!t) return;
        setErro('');
        const { data: novo, error } = await supabase
            .from('tasks')
            .insert({
                title: t,
                due_date: dataNova || null,
                assignee_id: resp || null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível criar a tarefa.');
        setTasks((prev) => [...prev, novo]);
        setTitulo('');
        setDataNova('');
    }

    async function alternarTask(t) {
        const campos = {
            done: !t.done,
            done_at: !t.done ? new Date().toISOString() : null,
        };
        setTasks((prev) =>
            prev.map((x) => (x.id === t.id ? { ...x, ...campos } : x))
        );
        const { error } = await supabase
            .from('tasks')
            .update(campos)
            .eq('id', t.id);
        if (error) {
            setErro('Não foi possível salvar.');
            setTasks((prev) => prev.map((x) => (x.id === t.id ? t : x)));
        }
    }

    async function removerTask(t) {
        setTasks((prev) => prev.filter((x) => x.id !== t.id));
        await supabase.from('tasks').delete().eq('id', t.id);
    }

    async function limparConcluidas() {
        setTasks((prev) => prev.filter((x) => !x.done));
        await supabase.from('tasks').delete().eq('done', true);
    }

    const pend = tasks.filter((t) => !t.done);
    const porData = (a, b) => a.due_date.localeCompare(b.due_date);
    const atrasadas = pend
        .filter((t) => t.due_date && t.due_date < hoje)
        .sort(porData);
    const deHoje = pend.filter((t) => t.due_date === hoje);
    const proximas = pend
        .filter((t) => t.due_date && t.due_date > hoje)
        .sort(porData);
    const semData = pend.filter((t) => !t.due_date);
    const feitas = tasks
        .filter((t) => t.done)
        .sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''));

    const linhaTask = (t) => {
        const rot = rotuloData(t.due_date, hoje);
        const atrasada = !t.done && t.due_date && t.due_date < hoje;
        const quem = nomeDe(t.assignee_id);
        const meta = [rot, quem ? `👤 ${quem}` : '']
            .filter(Boolean)
            .join(' · ');
        return (
            <li
                key={t.id}
                className='flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3'
            >
                <button
                    onClick={() => alternarTask(t)}
                    aria-label={t.done ? 'Reabrir tarefa' : 'Concluir tarefa'}
                    className={`grid place-items-center size-7 shrink-0 rounded-full border-2 text-sm ${
                        t.done ? 'bg-ok border-ok text-white' : 'border-line'
                    }`}
                >
                    {t.done && '✓'}
                </button>
                <div className='flex-1 min-w-0'>
                    <div
                        className={`truncate ${t.done ? 'line-through text-muted' : ''}`}
                    >
                        {t.title}
                    </div>
                    {meta && (
                        <div
                            className={`text-xs ${atrasada ? 'text-danger' : 'text-muted'}`}
                        >
                            {meta}
                        </div>
                    )}
                </div>
                {editando && (
                    <button
                        className='text-danger px-2'
                        onClick={() => removerTask(t)}
                        aria-label='Remover'
                    >
                        ✕
                    </button>
                )}
            </li>
        );
    };

    const secao = (nome, lista, cor = 'text-muted') =>
        lista.length > 0 && (
            <section className='mb-5'>
                <h2
                    className={`text-sm font-semibold uppercase tracking-wide mb-2 ${cor}`}
                >
                    {nome} · {lista.length}
                </h2>
                <ul className='grid gap-2'>{lista.map(linhaTask)}</ul>
            </section>
        );

    // =============== CASA ===============
    const selecionada = segHoje ? somar(segHoje, 7 * off) : null;
    const weekStr = selecionada ? fmt(selecionada) : '';
    const w = selecionada ? indiceSemana(selecionada) : 0;

    function responsavel(c) {
        if (!membros.length) return null;
        if (!c.rotate)
            return (
                membros.find((m) => m.id === c.fixed_member_id) || membros[0]
            );
        return membros[mod(w + (c.rotation_offset || 0), membros.length)];
    }

    const logDe = (c) =>
        logs.find((l) => l.chore_id === c.id && l.week_start === weekStr);

    async function alternarChore(c) {
        const existente = logDe(c);
        if (existente) {
            setLogs((prev) => prev.filter((l) => l.id !== existente.id));
            const { error } = await supabase
                .from('chore_logs')
                .delete()
                .eq('id', existente.id);
            if (error) {
                setErro('Não foi possível salvar.');
                setLogs((prev) => [...prev, existente]);
            }
        } else {
            const { data: novo, error } = await supabase
                .from('chore_logs')
                .insert({
                    chore_id: c.id,
                    week_start: weekStr,
                    done_by: responsavel(c)?.id || null,
                })
                .select()
                .single();
            if (error) return setErro('Não foi possível salvar.');
            setLogs((prev) => [...prev, novo]);
        }
    }

    async function atualizarChore(c, campos) {
        setChores((prev) =>
            prev.map((x) => (x.id === c.id ? { ...x, ...campos } : x))
        );
        const { error } = await supabase
            .from('chores')
            .update(campos)
            .eq('id', c.id);
        if (error) {
            setErro('Não foi possível salvar.');
            setChores((prev) => prev.map((x) => (x.id === c.id ? c : x)));
        }
    }

    const mudarResp = (c, valor) =>
        atualizarChore(c, {
            rotate: valor === 'rodizio',
            fixed_member_id: valor === 'rodizio' ? null : valor,
        });

    async function removerChore(c) {
        if (!confirm(`Remover "${c.name}"?`)) return;
        setChores((prev) => prev.filter((x) => x.id !== c.id));
        await supabase.from('chores').delete().eq('id', c.id);
    }

    async function adicionarChore() {
        const name = nomeChore.trim();
        if (!name) return;
        const rotate = fixoChore === 'rodizio';
        const { data: novo, error } = await supabase
            .from('chores')
            .insert({
                name,
                icon: iconeChore.trim() || '🧹',
                rotate,
                fixed_member_id: rotate ? null : fixoChore,
                rotation_offset: chores.length, // alterna o ponto de partida para equilibrar
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível criar a tarefa da casa.');
        setChores((prev) => [...prev, novo]);
        setNomeChore('');
    }

    async function renomearMembro(m, nome) {
        const name = nome.trim();
        if (!name || name === m.name) return;
        setMembros((prev) =>
            prev.map((x) => (x.id === m.id ? { ...x, name } : x))
        );
        const { error } = await supabase
            .from('household_members')
            .update({ name })
            .eq('id', m.id);
        if (error) setErro('Não foi possível renomear.');
    }

    const grupos = membros.map((m) => ({
        m,
        itens: chores.filter((c) => responsavel(c)?.id === m.id),
    }));
    const totalSemana = chores.length;
    const feitasSemana = chores.filter((c) => logDe(c)).length;

    const linhaChore = (c) => {
        const feito = !!logDe(c);
        return (
            <li
                key={c.id}
                className='rounded-xl border border-line bg-card px-4 py-3'
            >
                <div className='flex items-center gap-3'>
                    <button
                        onClick={() => alternarChore(c)}
                        aria-label={feito ? 'Desmarcar' : 'Marcar como feita'}
                        className={`grid place-items-center size-7 shrink-0 rounded-full border-2 text-sm ${
                            feito ? 'bg-ok border-ok text-white' : 'border-line'
                        }`}
                    >
                        {feito && '✓'}
                    </button>
                    <div className='flex-1 min-w-0'>
                        <div
                            className={`truncate ${feito ? 'line-through text-muted' : ''}`}
                        >
                            {c.icon} {c.name}
                        </div>
                        <div className='text-xs text-muted'>
                            {c.rotate ? 'Em rodízio' : 'Fixa'}
                        </div>
                    </div>
                </div>
                {editando && (
                    <div className='mt-3 grid gap-2 text-sm'>
                        <select
                            value={
                                c.rotate ? 'rodizio' : c.fixed_member_id || ''
                            }
                            onChange={(e) => mudarResp(c, e.target.value)}
                            className='rounded-lg border border-line bg-page px-2 py-2'
                        >
                            <option value='rodizio'>🔄 Rodízio semanal</option>
                            {membros.map((m) => (
                                <option key={m.id} value={m.id}>
                                    Sempre {m.name}
                                </option>
                            ))}
                        </select>
                        <div className='flex gap-4'>
                            {c.rotate && (
                                <button
                                    className='text-accent'
                                    onClick={() =>
                                        atualizarChore(c, {
                                            rotation_offset:
                                                (c.rotation_offset || 0) + 1,
                                        })
                                    }
                                >
                                    ⇄ Trocar quem faz esta semana
                                </button>
                            )}
                            <button
                                className='text-danger'
                                onClick={() => removerChore(c)}
                            >
                                Remover
                            </button>
                        </div>
                    </div>
                )}
            </li>
        );
    };

    // =============== TELA ===============
    return (
        <div>
            <div className='flex items-end justify-between mb-4'>
                <h1 className='text-2xl font-bold'>📋 Tarefas</h1>
                <button
                    className='text-sm text-accent'
                    onClick={() => setEditando(!editando)}
                >
                    {editando ? 'Concluir edição' : 'Editar'}
                </button>
            </div>

            <div className='grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1 mb-5'>
                {[
                    ['pontuais', 'Pontuais'],
                    ['casa', 'Casa'],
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

            {/* ---------- PONTUAIS ---------- */}
            {aba === 'pontuais' && (
                <>
                    <div className='rounded-2xl border border-line bg-card p-4 mb-6 grid gap-3'>
                        <input
                            className='w-full rounded-xl border border-line bg-page px-4 py-3'
                            placeholder='Ex: Ligar para o dentista, pagar o IPTU...'
                            value={titulo}
                            onChange={(e) => setTitulo(e.target.value)}
                            onKeyDown={(e) =>
                                e.key === 'Enter' && adicionarTask()
                            }
                        />
                        <div className='flex flex-wrap gap-2 items-center'>
                            <input
                                type='date'
                                value={dataNova}
                                onChange={(e) => setDataNova(e.target.value)}
                                style={{ colorScheme: 'light dark' }}
                                className='rounded-xl border border-line bg-page px-3 py-2.5'
                                aria-label='Data limite'
                            />
                            <button
                                type='button'
                                onClick={() => setDataNova(hoje)}
                                className='rounded-full border border-line px-3 py-1.5 text-sm'
                            >
                                Hoje
                            </button>
                            <button
                                type='button'
                                onClick={() =>
                                    hoje &&
                                    setDataNova(fmt(somar(paraData(hoje), 1)))
                                }
                                className='rounded-full border border-line px-3 py-1.5 text-sm'
                            >
                                Amanhã
                            </button>
                            {dataNova && (
                                <button
                                    type='button'
                                    onClick={() => setDataNova('')}
                                    className='text-sm text-muted'
                                >
                                    sem data
                                </button>
                            )}
                        </div>
                        <select
                            value={resp}
                            onChange={(e) => setResp(e.target.value)}
                            className='rounded-xl border border-line bg-page px-3 py-3'
                            aria-label='Responsável'
                        >
                            <option value=''>👤 Qualquer um</option>
                            {membros.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                        <button
                            className='rounded-xl bg-accent text-on-accent font-semibold py-3'
                            onClick={adicionarTask}
                        >
                            Adicionar tarefa
                        </button>
                    </div>

                    {carregando && (
                        <p className='text-sm text-muted'>Carregando...</p>
                    )}
                    {!carregando && pend.length === 0 && (
                        <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted mb-5'>
                            {feitas.length > 0
                                ? 'Tudo em dia 🎉'
                                : 'Nenhuma tarefa ainda.'}
                        </p>
                    )}

                    {secao('Atrasadas', atrasadas, 'text-danger')}
                    {secao('Hoje', deHoje, 'text-accent')}
                    {secao('Próximas', proximas)}
                    {secao('Sem data', semData)}

                    {feitas.length > 0 && (
                        <section>
                            <div className='flex items-center justify-between mb-2'>
                                <h2 className='text-sm font-semibold uppercase tracking-wide text-muted'>
                                    Concluídas · {feitas.length}
                                </h2>
                                <button
                                    className='text-sm text-danger'
                                    onClick={limparConcluidas}
                                >
                                    Limpar
                                </button>
                            </div>
                            <ul className='grid gap-2'>
                                {feitas.slice(0, 8).map(linhaTask)}
                            </ul>
                            {feitas.length > 8 && (
                                <p className='text-xs text-muted mt-2'>
                                    Mostrando as 8 mais recentes.
                                </p>
                            )}
                        </section>
                    )}
                </>
            )}

            {/* ---------- CASA ---------- */}
            {aba === 'casa' && (
                <>
                    <div className='flex items-center gap-2 mb-4'>
                        <button
                            disabled={off <= -8}
                            onClick={() => setOff(off - 1)}
                            className='rounded-xl border border-line bg-card px-4 py-2 disabled:opacity-30'
                        >
                            ‹
                        </button>
                        <div className='flex-1 text-center'>
                            <div className='font-semibold'>
                                {off === 0
                                    ? 'Esta semana'
                                    : off === 1
                                      ? 'Próxima semana'
                                      : off === -1
                                        ? 'Semana passada'
                                        : 'Semana'}
                            </div>
                            {selecionada && (
                                <div className='text-xs text-muted'>
                                    {curto(selecionada)} –{' '}
                                    {curto(somar(selecionada, 6))}
                                </div>
                            )}
                        </div>
                        <button
                            onClick={() => setOff(off + 1)}
                            className='rounded-xl border border-line bg-card px-4 py-2'
                        >
                            ›
                        </button>
                    </div>
                    {off !== 0 && (
                        <button
                            className='text-sm text-accent mb-4'
                            onClick={() => setOff(0)}
                        >
                            Voltar para esta semana
                        </button>
                    )}

                    {totalSemana > 0 && (
                        <div className='rounded-2xl border border-line bg-card p-4 mb-5'>
                            <div className='flex justify-between text-sm mb-2'>
                                <span className='font-medium'>
                                    {feitasSemana === totalSemana
                                        ? 'Casa em dia 🎉'
                                        : 'Progresso da semana'}
                                </span>
                                <span className='text-muted'>
                                    {feitasSemana}/{totalSemana}
                                </span>
                            </div>
                            <div className='h-2 rounded-full bg-line overflow-hidden'>
                                <div
                                    className='h-full bg-ok transition-all'
                                    style={{
                                        width: `${Math.round((feitasSemana / totalSemana) * 100)}%`,
                                    }}
                                />
                            </div>
                        </div>
                    )}

                    {carregando && (
                        <p className='text-sm text-muted'>Carregando...</p>
                    )}
                    {!carregando && chores.length === 0 && (
                        <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted mb-5'>
                            Nenhuma tarefa da casa ainda. Crie a primeira
                            abaixo.
                        </p>
                    )}

                    {grupos.map(
                        ({ m, itens }) =>
                            itens.length > 0 && (
                                <section key={m.id} className='mb-5'>
                                    <h2 className='text-sm font-semibold uppercase tracking-wide text-muted mb-2'>
                                        👤 {m.name} ·{' '}
                                        {itens.filter((c) => logDe(c)).length}/
                                        {itens.length}
                                    </h2>
                                    <ul className='grid gap-2'>
                                        {itens.map(linhaChore)}
                                    </ul>
                                </section>
                            )
                    )}

                    <div className='rounded-2xl border border-line bg-card p-4 mt-6 grid gap-3'>
                        <h2 className='font-semibold'>Nova tarefa da casa</h2>
                        <div className='flex gap-2'>
                            <input
                                className='w-16 rounded-xl border border-line bg-page px-2 py-3 text-center text-xl'
                                value={iconeChore}
                                maxLength={4}
                                onChange={(e) => setIconeChore(e.target.value)}
                                aria-label='Ícone (emoji)'
                            />
                            <input
                                className='flex-1 min-w-0 rounded-xl border border-line bg-page px-4 py-3'
                                placeholder='Ex: Lavar o banheiro'
                                value={nomeChore}
                                onChange={(e) => setNomeChore(e.target.value)}
                                onKeyDown={(e) =>
                                    e.key === 'Enter' && adicionarChore()
                                }
                            />
                        </div>
                        <select
                            value={fixoChore}
                            onChange={(e) => setFixoChore(e.target.value)}
                            className='rounded-xl border border-line bg-page px-3 py-3'
                            aria-label='Quem faz'
                        >
                            <option value='rodizio'>🔄 Rodízio semanal</option>
                            {membros.map((m) => (
                                <option key={m.id} value={m.id}>
                                    Sempre {m.name}
                                </option>
                            ))}
                        </select>
                        <button
                            className='rounded-xl bg-accent text-on-accent font-semibold py-3'
                            onClick={adicionarChore}
                        >
                            Criar
                        </button>
                    </div>

                    <button
                        className='mt-5 text-sm text-muted'
                        onClick={() => setAjustes(!ajustes)}
                    >
                        ⚙ Nomes das pessoas
                    </button>
                    {ajustes && (
                        <div className='rounded-2xl border border-line bg-card p-4 mt-2 grid gap-2'>
                            {membros.map((m) => (
                                <input
                                    key={m.id}
                                    className='rounded-xl border border-line bg-page px-3 py-2'
                                    defaultValue={m.name}
                                    aria-label='Nome'
                                    onBlur={(e) =>
                                        renomearMembro(m, e.target.value)
                                    }
                                />
                            ))}
                            <p className='text-xs text-muted'>
                                O nome é salvo ao sair do campo.
                            </p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
