'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/dates';
import { brl, brlInt, lerValor } from '@/lib/dinheiro';
import { useEu } from '@/components/Eu';

const paraData = (s) => {
    const [a, m, d] = s.split('-').map(Number);
    return new Date(a, m - 1, d);
};
const dataCurta = (s) =>
    paraData(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
const dataLonga = (s) =>
    paraData(s).toLocaleDateString('pt-BR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
const RAPIDOS = [50, 100, 200, 500];
const num = (v) => Number(v) || 0;

export default function Financas() {
    const { membros, eu } = useEu();
    const [aba, setAba] = useState('metas');
    const [hoje, setHoje] = useState('');
    const [goals, setGoals] = useState([]);
    const [deposits, setDeposits] = useState([]);
    const [trips, setTrips] = useState([]);
    const [listas, setListas] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [editando, setEditando] = useState(false);

    // metas
    const [nomeNovo, setNomeNovo] = useState('');
    const [iconeNovo, setIconeNovo] = useState('🎯');
    const [alvoNovo, setAlvoNovo] = useState('');
    const [prazoNovo, setPrazoNovo] = useState('');
    const [painel, setPainel] = useState(null); // { id, tipo: "dep" | "ret" }
    const [valor, setValor] = useState('');
    const [nota, setNota] = useState('');
    const [historico, setHistorico] = useState(null); // id da meta com histórico aberto

    // mercado
    const [abrirCompra, setAbrirCompra] = useState(false);
    const [totalCompra, setTotalCompra] = useState('');
    const [lojaCompra, setLojaCompra] = useState('');
    const [dataCompra, setDataCompra] = useState('');
    const [listaCompra, setListaCompra] = useState('');

    useEffect(() => {
        const h = fmt(new Date());
        setHoje(h);
        setDataCompra(h);
        (async () => {
            const [g, d, t, l] = await Promise.all([
                supabase.from('savings_goals').select('*').order('created_at'),
                supabase
                    .from('savings_deposits')
                    .select('*')
                    .order('made_on', { ascending: false })
                    .order('created_at', { ascending: false }),
                supabase
                    .from('grocery_trips')
                    .select('*')
                    .order('trip_date', { ascending: false })
                    .order('created_at', { ascending: false })
                    .limit(500),
                supabase
                    .from('shopping_lists')
                    .select('id, name, icon')
                    .order('position'),
            ]);
            if (g.error || d.error || t.error) {
                setErro(
                    'Não foi possível carregar. Se acabou de atualizar o app, rode o SQL da rodada 2 no Supabase.'
                );
            }
            setGoals(g.data || []);
            setDeposits(d.data || []);
            setTrips(t.data || []);
            setListas(l.data || []);
            setListaCompra((l.data || [])[0]?.id || '');
            setCarregando(false);
        })();
    }, []);

    const nomeMembro = (id) => membros.find((m) => m.id === id)?.name;

    // =================== METAS ===================
    const guardado = (goalId) =>
        deposits
            .filter((d) => d.goal_id === goalId)
            .reduce((s, d) => s + num(d.amount), 0);
    const totalGuardado = goals.reduce((s, g) => s + guardado(g.id), 0);
    const totalAlvo = goals.reduce((s, g) => s + num(g.target_amount), 0);

    function porMes(g, falta) {
        if (!g.deadline || falta <= 0 || !hoje) return null;
        const dias = Math.round(
            (paraData(g.deadline) - paraData(hoje)) / 86400000
        );
        if (dias <= 0) return { vencido: true };
        const meses = Math.max(1, Math.ceil(dias / 30.4375));
        return { meses, valor: falta / meses };
    }

    async function criarMeta() {
        const name = nomeNovo.trim();
        const alvo = lerValor(alvoNovo);
        if (!name || !alvo || alvo <= 0)
            return setErro('Informe o nome e o valor da meta (ex: 15000).');
        setErro('');
        const { data, error } = await supabase
            .from('savings_goals')
            .insert({
                name,
                icon: iconeNovo.trim() || '🎯',
                target_amount: alvo,
                deadline: prazoNovo || null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível criar a meta.');
        setGoals((prev) => [...prev, data]);
        setNomeNovo('');
        setAlvoNovo('');
        setPrazoNovo('');
    }

    async function atualizarMeta(g, campos) {
        setGoals((prev) =>
            prev.map((x) => (x.id === g.id ? { ...x, ...campos } : x))
        );
        const { error } = await supabase
            .from('savings_goals')
            .update(campos)
            .eq('id', g.id);
        if (error) {
            setErro('Não foi possível salvar.');
            setGoals((prev) => prev.map((x) => (x.id === g.id ? g : x)));
        }
    }

    async function excluirMeta(g) {
        if (!confirm(`Excluir a meta "${g.name}" e todo o histórico dela?`))
            return;
        setGoals((prev) => prev.filter((x) => x.id !== g.id));
        setDeposits((prev) => prev.filter((d) => d.goal_id !== g.id));
        await supabase.from('savings_goals').delete().eq('id', g.id);
    }

    function abrirPainel(g, tipo) {
        setErro('');
        setValor('');
        setNota('');
        setPainel(
            painel && painel.id === g.id && painel.tipo === tipo
                ? null
                : { id: g.id, tipo }
        );
    }

    async function registrar(g) {
        const v = lerValor(valor);
        if (!v || v <= 0)
            return setErro('Informe um valor válido (ex: 250 ou 250,50).');
        if (painel.tipo === 'ret' && v > guardado(g.id))
            return setErro('Você não tem tanto guardado nesta meta.');
        setErro('');
        const { data, error } = await supabase
            .from('savings_deposits')
            .insert({
                goal_id: g.id,
                amount: painel.tipo === 'ret' ? -v : v,
                note: nota.trim() || null,
                made_on: hoje,
                member_id: eu?.id || null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível registrar.');
        setDeposits((prev) => [data, ...prev]);
        setPainel(null);
        setValor('');
        setNota('');
    }

    async function removerDeposito(d) {
        setDeposits((prev) => prev.filter((x) => x.id !== d.id));
        const { error } = await supabase
            .from('savings_deposits')
            .delete()
            .eq('id', d.id);
        if (error) {
            setErro('Não foi possível remover.');
            setDeposits((prev) => [d, ...prev]);
        }
    }

    // =================== MERCADO ===================
    const meses = (() => {
        if (!hoje) return [];
        const [ay, am] = hoje.split('-').map(Number);
        return Array.from({ length: 6 }, (_, i) => {
            const d = new Date(ay, am - 1 - (5 - i), 1);
            return {
                key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
                label: d
                    .toLocaleDateString('pt-BR', { month: 'short' })
                    .replace('.', ''),
            };
        });
    })();
    const totalMes = (key) =>
        trips
            .filter((t) => t.trip_date.startsWith(key))
            .reduce((s, t) => s + num(t.total), 0);
    const serie = meses.map((m) => ({ ...m, total: totalMes(m.key) }));
    const maxSerie = Math.max(1, ...serie.map((s) => s.total));
    const atual = serie[serie.length - 1]?.total ?? 0;
    const anterior = serie[serie.length - 2]?.total ?? 0;
    const variacao =
        anterior > 0 ? Math.round(((atual - anterior) / anterior) * 100) : null;
    const chaves = new Set(meses.map((m) => m.key));
    const tripsPeriodo = trips.filter((t) =>
        chaves.has(t.trip_date.slice(0, 7))
    );
    const mediaCompra = tripsPeriodo.length
        ? tripsPeriodo.reduce((s, t) => s + num(t.total), 0) /
          tripsPeriodo.length
        : 0;
    const comprasMes = trips.filter(
        (t) =>
            meses.length && t.trip_date.startsWith(meses[meses.length - 1].key)
    ).length;
    const listaNome = (id) => listas.find((l) => l.id === id);

    async function registrarCompra() {
        const total = lerValor(totalCompra);
        if (!total || total <= 0)
            return setErro('Informe o valor total da compra (ex: 235,90).');
        setErro('');
        const { data, error } = await supabase
            .from('grocery_trips')
            .insert({
                total,
                store: lojaCompra.trim() || null,
                trip_date: dataCompra || hoje,
                list_id: listaCompra || null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível registrar a compra.');
        setTrips((prev) =>
            [data, ...prev].sort((a, b) =>
                b.trip_date.localeCompare(a.trip_date)
            )
        );
        setTotalCompra('');
        setLojaCompra('');
        setAbrirCompra(false);
    }

    async function removerCompra(t) {
        if (!confirm('Remover esta compra do histórico?')) return;
        setTrips((prev) => prev.filter((x) => x.id !== t.id));
        await supabase.from('grocery_trips').delete().eq('id', t.id);
    }

    // =================== TELA ===================
    return (
        <div>
            <div className='flex items-end justify-between mb-4'>
                <h1 className='text-2xl font-bold'>💰 Finanças</h1>
                <button
                    className='text-sm text-accent'
                    onClick={() => setEditando(!editando)}
                >
                    {editando ? 'Concluir edição' : 'Editar'}
                </button>
            </div>

            <div className='grid grid-cols-2 gap-1 rounded-xl bg-line/60 p-1 mb-5'>
                {[
                    ['metas', 'Metas'],
                    ['mercado', 'Mercado'],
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

            {/* ================= METAS ================= */}
            {aba === 'metas' && (
                <>
                    {goals.length > 0 && (
                        <div className='rounded-2xl border border-line bg-card p-5 mb-4'>
                            <div className='text-xs text-muted'>
                                Total guardado
                            </div>
                            <div className='text-3xl font-bold mt-1'>
                                {brl(totalGuardado)}
                            </div>
                            <div className='text-sm text-muted mt-1'>
                                de {brl(totalAlvo)} em {goals.length}{' '}
                                {goals.length === 1 ? 'meta' : 'metas'}
                            </div>
                        </div>
                    )}

                    {carregando && (
                        <p className='text-sm text-muted'>Carregando...</p>
                    )}
                    {!carregando && goals.length === 0 && (
                        <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted mb-4'>
                            Nenhuma meta ainda. Crie a primeira abaixo (ex:
                            Reserva de emergência, Viagem, Carro).
                        </p>
                    )}

                    <div className='grid gap-3 mb-6'>
                        {goals.map((g) => {
                            const alvo = num(g.target_amount);
                            const total = guardado(g.id);
                            const falta = Math.max(0, alvo - total);
                            const pct = Math.min(
                                100,
                                Math.round((total / alvo) * 100)
                            );
                            const atingida = total >= alvo;
                            const plano = porMes(g, falta);
                            const deps = deposits.filter(
                                (d) => d.goal_id === g.id
                            );
                            const painelAberto = painel && painel.id === g.id;

                            return (
                                <div
                                    key={g.id}
                                    className='rounded-2xl border border-line bg-card p-4'
                                >
                                    <div className='flex items-start gap-3'>
                                        <span className='text-3xl leading-none'>
                                            {g.icon}
                                        </span>
                                        <div className='flex-1 min-w-0'>
                                            <div className='font-semibold truncate'>
                                                {g.name}
                                            </div>
                                            <div className='text-sm text-muted'>
                                                {brl(total)}{' '}
                                                <span className='opacity-70'>
                                                    de {brl(alvo)}
                                                </span>
                                            </div>
                                        </div>
                                        <span
                                            className={`text-lg font-bold ${atingida ? 'text-ok' : ''}`}
                                        >
                                            {pct}%
                                        </span>
                                    </div>

                                    <div className='h-3 rounded-full bg-line overflow-hidden my-3'>
                                        <div
                                            className={`h-full transition-all ${atingida ? 'bg-ok' : 'bg-accent'}`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>

                                    <div className='text-sm'>
                                        {atingida ? (
                                            <span className='text-ok font-medium'>
                                                Meta atingida 🎉
                                            </span>
                                        ) : (
                                            <span>
                                                Faltam{' '}
                                                <strong>{brl(falta)}</strong>
                                            </span>
                                        )}
                                    </div>
                                    {g.deadline && (
                                        <div className='text-xs text-muted mt-1'>
                                            Prazo: {dataLonga(g.deadline)}
                                            {plano?.vencido && (
                                                <span className='text-danger'>
                                                    {' '}
                                                    · prazo vencido
                                                </span>
                                            )}
                                            {plano && !plano.vencido && (
                                                <>
                                                    {' '}
                                                    · para chegar a tempo,
                                                    guarde ≈{' '}
                                                    <strong>
                                                        {brl(plano.valor)}
                                                    </strong>
                                                    /mês ({plano.meses}{' '}
                                                    {plano.meses === 1
                                                        ? 'mês'
                                                        : 'meses'}
                                                    )
                                                </>
                                            )}
                                        </div>
                                    )}

                                    <div className='flex gap-2 mt-3'>
                                        <button
                                            onClick={() =>
                                                abrirPainel(g, 'dep')
                                            }
                                            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
                                                painelAberto &&
                                                painel.tipo === 'dep'
                                                    ? 'bg-accent text-on-accent'
                                                    : 'border border-accent text-accent'
                                            }`}
                                        >
                                            + Depositar
                                        </button>
                                        <button
                                            onClick={() =>
                                                abrirPainel(g, 'ret')
                                            }
                                            className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${
                                                painelAberto &&
                                                painel.tipo === 'ret'
                                                    ? 'bg-line'
                                                    : 'border border-line text-muted'
                                            }`}
                                        >
                                            − Retirar
                                        </button>
                                    </div>

                                    {painelAberto && (
                                        <div className='mt-3 grid gap-2 rounded-xl bg-page p-3'>
                                            <input
                                                autoFocus
                                                inputMode='decimal'
                                                className='rounded-xl border border-line bg-card px-4 py-3'
                                                placeholder={
                                                    painel.tipo === 'dep'
                                                        ? 'Quanto vai guardar? (R$)'
                                                        : 'Quanto vai retirar? (R$)'
                                                }
                                                value={valor}
                                                onChange={(e) =>
                                                    setValor(e.target.value)
                                                }
                                                onKeyDown={(e) =>
                                                    e.key === 'Enter' &&
                                                    registrar(g)
                                                }
                                            />
                                            <div className='flex flex-wrap gap-2'>
                                                {RAPIDOS.map((r) => (
                                                    <button
                                                        key={r}
                                                        type='button'
                                                        onClick={() =>
                                                            setValor(String(r))
                                                        }
                                                        className='rounded-full border border-line bg-card px-3 py-1 text-sm'
                                                    >
                                                        {brlInt(r)}
                                                    </button>
                                                ))}
                                            </div>
                                            <input
                                                className='rounded-xl border border-line bg-card px-4 py-3'
                                                placeholder='Observação (opcional)'
                                                value={nota}
                                                onChange={(e) =>
                                                    setNota(e.target.value)
                                                }
                                                onKeyDown={(e) =>
                                                    e.key === 'Enter' &&
                                                    registrar(g)
                                                }
                                            />
                                            <button
                                                className='rounded-xl bg-accent text-on-accent font-semibold py-3'
                                                onClick={() => registrar(g)}
                                            >
                                                {painel.tipo === 'dep'
                                                    ? 'Guardar'
                                                    : 'Retirar'}
                                            </button>
                                        </div>
                                    )}

                                    {deps.length > 0 && (
                                        <button
                                            className='mt-3 text-sm text-muted'
                                            onClick={() =>
                                                setHistorico(
                                                    historico === g.id
                                                        ? null
                                                        : g.id
                                                )
                                            }
                                        >
                                            {historico === g.id ? '▾' : '▸'}{' '}
                                            Histórico ({deps.length})
                                        </button>
                                    )}
                                    {historico === g.id && (
                                        <ul className='mt-2 grid gap-1.5'>
                                            {deps.slice(0, 10).map((d) => {
                                                const quem = nomeMembro(
                                                    d.member_id
                                                );
                                                return (
                                                    <li
                                                        key={d.id}
                                                        className='flex items-center gap-2 text-sm'
                                                    >
                                                        <span className='text-muted w-14 shrink-0'>
                                                            {dataCurta(
                                                                d.made_on
                                                            )}
                                                        </span>
                                                        <span
                                                            className={`w-28 shrink-0 font-medium ${num(d.amount) < 0 ? 'text-danger' : 'text-ok'}`}
                                                        >
                                                            {num(d.amount) > 0
                                                                ? '+'
                                                                : '−'}{' '}
                                                            {brl(
                                                                Math.abs(
                                                                    num(
                                                                        d.amount
                                                                    )
                                                                )
                                                            )}
                                                        </span>
                                                        <span className='flex-1 min-w-0 truncate text-muted'>
                                                            {[
                                                                d.note,
                                                                quem &&
                                                                    `👤 ${quem}`,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(' · ')}
                                                        </span>
                                                        {editando && (
                                                            <button
                                                                className='text-danger px-1'
                                                                onClick={() =>
                                                                    removerDeposito(
                                                                        d
                                                                    )
                                                                }
                                                                aria-label='Remover'
                                                            >
                                                                ✕
                                                            </button>
                                                        )}
                                                    </li>
                                                );
                                            })}
                                            {deps.length > 10 && (
                                                <li className='text-xs text-muted'>
                                                    Mostrando os 10 mais
                                                    recentes.
                                                </li>
                                            )}
                                        </ul>
                                    )}

                                    {editando && (
                                        <div
                                            key={g.id}
                                            className='mt-4 grid gap-2 border-t border-line pt-3'
                                        >
                                            <div className='flex gap-2'>
                                                <input
                                                    className='w-16 rounded-xl border border-line bg-page px-2 py-2 text-center text-xl'
                                                    defaultValue={g.icon}
                                                    maxLength={4}
                                                    aria-label='Ícone (emoji)'
                                                    onBlur={(e) =>
                                                        e.target.value.trim() &&
                                                        atualizarMeta(g, {
                                                            icon: e.target.value.trim(),
                                                        })
                                                    }
                                                />
                                                <input
                                                    className='flex-1 min-w-0 rounded-xl border border-line bg-page px-3 py-2'
                                                    defaultValue={g.name}
                                                    aria-label='Nome da meta'
                                                    onBlur={(e) =>
                                                        e.target.value.trim() &&
                                                        atualizarMeta(g, {
                                                            name: e.target.value.trim(),
                                                        })
                                                    }
                                                />
                                            </div>
                                            <div className='flex gap-2'>
                                                <input
                                                    inputMode='decimal'
                                                    className='flex-1 min-w-0 rounded-xl border border-line bg-page px-3 py-2'
                                                    defaultValue={String(
                                                        alvo
                                                    ).replace('.', ',')}
                                                    aria-label='Valor da meta'
                                                    onBlur={(e) => {
                                                        const v = lerValor(
                                                            e.target.value
                                                        );
                                                        if (v && v > 0)
                                                            atualizarMeta(g, {
                                                                target_amount:
                                                                    v,
                                                            });
                                                    }}
                                                />
                                                <input
                                                    type='date'
                                                    style={{
                                                        colorScheme:
                                                            'light dark',
                                                    }}
                                                    className='rounded-xl border border-line bg-page px-3 py-2'
                                                    defaultValue={
                                                        g.deadline || ''
                                                    }
                                                    aria-label='Prazo'
                                                    onChange={(e) =>
                                                        atualizarMeta(g, {
                                                            deadline:
                                                                e.target
                                                                    .value ||
                                                                null,
                                                        })
                                                    }
                                                />
                                            </div>
                                            <button
                                                className='text-sm text-danger text-left'
                                                onClick={() => excluirMeta(g)}
                                            >
                                                Excluir esta meta
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <div className='rounded-2xl border border-line bg-card p-4 grid gap-3'>
                        <h2 className='font-semibold'>Nova meta</h2>
                        <div className='flex gap-2'>
                            <input
                                className='w-16 rounded-xl border border-line bg-page px-2 py-3 text-center text-xl'
                                value={iconeNovo}
                                maxLength={4}
                                onChange={(e) => setIconeNovo(e.target.value)}
                                aria-label='Ícone (emoji)'
                            />
                            <input
                                className='flex-1 min-w-0 rounded-xl border border-line bg-page px-4 py-3'
                                placeholder='Ex: Reserva de emergência'
                                value={nomeNovo}
                                onChange={(e) => setNomeNovo(e.target.value)}
                            />
                        </div>
                        <input
                            inputMode='decimal'
                            className='rounded-xl border border-line bg-page px-4 py-3'
                            placeholder='Valor da meta em R$ (ex: 15000)'
                            value={alvoNovo}
                            onChange={(e) => setAlvoNovo(e.target.value)}
                        />
                        <label className='grid gap-1 text-sm text-muted'>
                            Prazo (opcional)
                            <input
                                type='date'
                                style={{ colorScheme: 'light dark' }}
                                className='rounded-xl border border-line bg-page px-3 py-3 text-ink'
                                value={prazoNovo}
                                onChange={(e) => setPrazoNovo(e.target.value)}
                            />
                        </label>
                        <button
                            className='rounded-xl bg-accent text-on-accent font-semibold py-3'
                            onClick={criarMeta}
                        >
                            Criar meta
                        </button>
                    </div>
                </>
            )}

            {/* ================= MERCADO ================= */}
            {aba === 'mercado' && (
                <>
                    <div className='grid grid-cols-2 gap-3 mb-4'>
                        <div className='rounded-2xl border border-line bg-card p-4'>
                            <div className='text-xs text-muted'>Este mês</div>
                            <div className='text-2xl font-bold mt-1'>
                                {brl(atual)}
                            </div>
                            <div className='text-xs mt-1'>
                                {variacao === null ? (
                                    <span className='text-muted'>
                                        sem mês anterior para comparar
                                    </span>
                                ) : (
                                    <span
                                        className={
                                            variacao > 0
                                                ? 'text-danger'
                                                : 'text-ok'
                                        }
                                    >
                                        {variacao > 0
                                            ? '↑'
                                            : variacao < 0
                                              ? '↓'
                                              : '='}{' '}
                                        {Math.abs(variacao)}% vs mês anterior
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className='rounded-2xl border border-line bg-card p-4'>
                            <div className='text-xs text-muted'>
                                Média por compra
                            </div>
                            <div className='text-2xl font-bold mt-1'>
                                {tripsPeriodo.length ? brl(mediaCompra) : '–'}
                            </div>
                            <div className='text-xs text-muted mt-1'>
                                {comprasMes}{' '}
                                {comprasMes === 1 ? 'compra' : 'compras'} este
                                mês
                            </div>
                        </div>
                    </div>

                    <div className='rounded-2xl border border-line bg-card p-4 mb-5'>
                        <div className='text-sm font-semibold mb-3'>
                            Últimos 6 meses
                        </div>
                        <div className='flex items-end gap-2 h-40'>
                            {serie.map((s, i) => (
                                <div
                                    key={s.key}
                                    className='flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1'
                                >
                                    <span className='text-[10px] text-muted truncate max-w-full'>
                                        {s.total > 0 ? brlInt(s.total) : ''}
                                    </span>
                                    <div
                                        className={`w-full rounded-t-md ${i === serie.length - 1 ? 'bg-accent' : 'bg-accent/40'}`}
                                        style={{
                                            height: `${s.total > 0 ? Math.max(4, (s.total / maxSerie) * 100) : 0}%`,
                                        }}
                                    />
                                    <span className='text-xs text-muted capitalize'>
                                        {s.label}
                                    </span>
                                </div>
                            ))}
                        </div>
                        {trips.length === 0 && (
                            <p className='text-xs text-muted mt-3 text-center'>
                                Os valores aparecem aqui quando você finalizar
                                uma compra na tela de Compras.
                            </p>
                        )}
                    </div>

                    <div className='flex items-center justify-between mb-2'>
                        <h2 className='text-sm font-semibold text-muted uppercase tracking-wide'>
                            Compras registradas
                        </h2>
                        <button
                            className='text-sm text-accent'
                            onClick={() => setAbrirCompra(!abrirCompra)}
                        >
                            {abrirCompra ? 'Fechar' : '＋ Registrar'}
                        </button>
                    </div>

                    {abrirCompra && (
                        <div className='rounded-2xl border border-line bg-card p-4 mb-4 grid gap-3'>
                            <input
                                autoFocus
                                inputMode='decimal'
                                className='rounded-xl border border-line bg-page px-4 py-3'
                                placeholder='Total em R$ (ex: 235,90)'
                                value={totalCompra}
                                onChange={(e) => setTotalCompra(e.target.value)}
                            />
                            <input
                                className='rounded-xl border border-line bg-page px-4 py-3'
                                placeholder='Mercado (opcional)'
                                value={lojaCompra}
                                onChange={(e) => setLojaCompra(e.target.value)}
                            />
                            <div className='flex gap-2'>
                                <input
                                    type='date'
                                    style={{ colorScheme: 'light dark' }}
                                    className='flex-1 min-w-0 rounded-xl border border-line bg-page px-3 py-3'
                                    value={dataCompra}
                                    onChange={(e) =>
                                        setDataCompra(e.target.value)
                                    }
                                />
                                <select
                                    className='flex-1 min-w-0 rounded-xl border border-line bg-page px-3 py-3'
                                    value={listaCompra}
                                    onChange={(e) =>
                                        setListaCompra(e.target.value)
                                    }
                                >
                                    <option value=''>Sem lista</option>
                                    {listas.map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {l.icon} {l.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <button
                                className='rounded-xl bg-accent text-on-accent font-semibold py-3'
                                onClick={registrarCompra}
                            >
                                Salvar compra
                            </button>
                        </div>
                    )}

                    {carregando && (
                        <p className='text-sm text-muted'>Carregando...</p>
                    )}
                    {!carregando && trips.length === 0 && (
                        <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                            Nenhuma compra registrada ainda.
                        </p>
                    )}

                    <ul className='grid gap-2'>
                        {trips.slice(0, 15).map((t) => {
                            const l = listaNome(t.list_id);
                            return (
                                <li
                                    key={t.id}
                                    className='flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3'
                                >
                                    <div className='flex-1 min-w-0'>
                                        <div className='truncate font-medium'>
                                            {t.store ||
                                                (l
                                                    ? `${l.icon} ${l.name}`
                                                    : 'Compra')}
                                        </div>
                                        <div className='text-xs text-muted truncate'>
                                            {[
                                                dataCurta(t.trip_date),
                                                t.items_count
                                                    ? `${t.items_count} ${t.items_count === 1 ? 'item' : 'itens'}`
                                                    : null,
                                                t.store && l
                                                    ? `${l.icon} ${l.name}`
                                                    : null,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </div>
                                    </div>
                                    <span className='font-semibold'>
                                        {brl(t.total)}
                                    </span>
                                    {editando && (
                                        <button
                                            className='text-danger px-1'
                                            onClick={() => removerCompra(t)}
                                            aria-label='Remover'
                                        >
                                            ✕
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                    {trips.length > 15 && (
                        <p className='text-xs text-muted mt-2'>
                            Mostrando as 15 mais recentes.
                        </p>
                    )}
                </>
            )}
        </div>
    );
}
