'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/dates';
import { lerValor } from '@/lib/dinheiro';

// Ordem pensada no caminho do mercado
const CATEGORIAS = [
    'Hortifruti',
    'Padaria',
    'Açougue',
    'Laticínios e frios',
    'Mercearia',
    'Bebidas',
    'Congelados',
    'Limpeza',
    'Higiene',
    'Outros',
];
const ICONE = {
    Hortifruti: '🥬',
    Padaria: '🥖',
    Açougue: '🥩',
    'Laticínios e frios': '🧀',
    Mercearia: '🥫',
    Bebidas: '🥤',
    Congelados: '🧊',
    Limpeza: '🧽',
    Higiene: '🧴',
    Outros: '📦',
};

const catDe = (i) => (CATEGORIAS.includes(i.category) ? i.category : 'Outros');
const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function SelectSecao({ value, onChange, className = '' }) {
    return (
        <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`rounded-xl border border-line bg-card px-3 py-3 ${className}`}
        >
            {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                    {ICONE[c]} {c}
                </option>
            ))}
        </select>
    );
}

function Stepper({ valor, onMenos, onMais, lixeira = false }) {
    return (
        <div className='flex items-center gap-1 shrink-0'>
            <button
                type='button'
                onClick={onMenos}
                aria-label={lixeira ? 'Remover item' : 'Diminuir quantidade'}
                className='grid place-items-center size-10 rounded-xl border border-line bg-page leading-none'
            >
                <span className={lixeira ? 'text-base' : 'text-xl'}>
                    {lixeira ? '🗑' : '−'}
                </span>
            </button>
            <span className='w-8 text-center font-semibold tabular-nums'>
                {valor}
            </span>
            <button
                type='button'
                onClick={onMais}
                aria-label='Aumentar quantidade'
                className='grid place-items-center size-10 rounded-xl border border-line bg-page text-xl leading-none'
            >
                +
            </button>
        </div>
    );
}

function Linha({ item, onToggle, onQtd, editando, agrupar, onCategoria }) {
    const qtd = item.quantity ?? 1;
    return (
        <li className='rounded-xl border border-line bg-card pl-4 pr-2 py-2'>
            <div className='flex items-center gap-2'>
                <button
                    onClick={() => onToggle(item)}
                    className='flex flex-1 min-w-0 items-center gap-3 text-left py-1'
                >
                    <span
                        className={`grid place-items-center size-6 shrink-0 rounded-full border-2 text-xs ${
                            item.done
                                ? 'bg-ok border-ok text-white'
                                : 'border-line'
                        }`}
                    >
                        {item.done && '✓'}
                    </span>
                    <span
                        className={`truncate ${item.done ? 'line-through text-muted' : ''}`}
                    >
                        {item.name}
                    </span>
                </button>
                {item.done ? (
                    qtd > 1 && (
                        <span className='text-sm text-muted pr-2'>×{qtd}</span>
                    )
                ) : (
                    <Stepper
                        valor={qtd}
                        lixeira={qtd === 1}
                        onMenos={() => onQtd(item, qtd - 1)}
                        onMais={() => onQtd(item, qtd + 1)}
                    />
                )}
            </div>
            {editando && agrupar && !item.done && (
                <select
                    value={catDe(item)}
                    onChange={(e) => onCategoria(item, e.target.value)}
                    className='mt-2 mb-1 w-full rounded-lg border border-line bg-page px-2 py-1.5 text-sm'
                >
                    {CATEGORIAS.map((c) => (
                        <option key={c} value={c}>
                            {ICONE[c]} {c}
                        </option>
                    ))}
                </select>
            )}
        </li>
    );
}

export default function Compras() {
    const [lists, setLists] = useState([]);
    const [items, setItems] = useState([]);
    const [defaults, setDefaults] = useState([]);
    const [listaId, setListaId] = useState(null);
    const [texto, setTexto] = useState('');
    const [qtdNova, setQtdNova] = useState(1);
    const [catNova, setCatNova] = useState('Outros');
    const [editando, setEditando] = useState(false);
    const [ajustes, setAjustes] = useState(false);
    const [novaLista, setNovaLista] = useState(null); // null = fechado
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');
    const [fechando, setFechando] = useState(false);
    const [totalCompra, setTotalCompra] = useState('');
    const [lojaCompra, setLojaCompra] = useState('');
    const [limparAoFinalizar, setLimparAoFinalizar] = useState(true);

    useEffect(() => {
        (async () => {
            const [l, a, b] = await Promise.all([
                supabase
                    .from('shopping_lists')
                    .select('*')
                    .order('position')
                    .order('created_at'),
                supabase.from('shopping_items').select('*').order('created_at'),
                supabase.from('shopping_defaults').select('*').order('name'),
            ]);
            if (l.error || a.error || b.error) {
                setErro(
                    'Não foi possível carregar. Se acabou de atualizar o app, rode o SQL da rodada 2 no Supabase.'
                );
            }
            const listas = l.data || [];
            setLists(listas);
            setItems(a.data || []);
            setDefaults(b.data || []);
            let salvo = null;
            try {
                salvo = localStorage.getItem('hub:lista');
            } catch {}
            setListaId(
                listas.find((x) => x.id === salvo)?.id ?? listas[0]?.id ?? null
            );
            setCarregando(false);
        })();
    }, []);

    function escolher(id) {
        setListaId(id);
        setEditando(false);
        setAjustes(false);
        setTexto('');
        try {
            if (id) localStorage.setItem('hub:lista', id);
        } catch {}
    }

    const lista = lists.find((l) => l.id === listaId) || null;
    const agrupar = !!lista?.group_by_category;
    const itensL = items.filter((i) => i.list_id === listaId);
    const defaultsL = defaults.filter((d) => d.list_id === listaId);
    const pendentes = itensL.filter((i) => !i.done);
    const comprados = itensL.filter((i) => i.done);

    const grupos = CATEGORIAS.map((c) => ({
        c,
        itens: pendentes.filter((i) => catDe(i) === c),
    })).filter((g) => g.itens.length > 0);

    // ---------- itens ----------
    async function atualizar(id, campos) {
        const antes = items.find((i) => i.id === id);
        setItems((prev) =>
            prev.map((i) => (i.id === id ? { ...i, ...campos } : i))
        );
        const { error } = await supabase
            .from('shopping_items')
            .update(campos)
            .eq('id', id);
        if (error) {
            setErro('Não foi possível salvar. Tente de novo.');
            setItems((prev) => prev.map((i) => (i.id === id ? antes : i)));
        }
    }

    const alternar = (item) => atualizar(item.id, { done: !item.done });

    async function remover(item) {
        const antes = items;
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        const { error } = await supabase
            .from('shopping_items')
            .delete()
            .eq('id', item.id);
        if (error) {
            setErro('Não foi possível remover.');
            setItems(antes);
        }
    }

    function mudarQtd(item, nova) {
        if (nova < 1) return remover(item);
        atualizar(item.id, { quantity: nova });
    }

    // se o item já é conhecido (atalho ou histórico da lista), reaproveita a seção dele
    function categoriaPara(nome, fallback) {
        const d = defaultsL.find((x) => igual(x.name, nome) && x.category);
        if (d) return d.category;
        const it = itensL.find((x) => igual(x.name, nome) && x.category);
        return it ? it.category : fallback;
    }

    async function adicionar(nome, qtd = 1, cat) {
        const name = nome.trim();
        if (!name || !listaId) return;
        setErro('');

        const pend = pendentes.find((i) => igual(i.name, name));
        if (pend)
            return atualizar(pend.id, { quantity: (pend.quantity ?? 1) + qtd });

        const comp = comprados.find((i) => igual(i.name, name));
        if (comp) return atualizar(comp.id, { done: false, quantity: qtd });

        const { data, error } = await supabase
            .from('shopping_items')
            .insert({
                name,
                quantity: qtd,
                list_id: listaId,
                category: agrupar ? cat || 'Outros' : null,
            })
            .select()
            .single();
        if (error) return setErro('Não foi possível adicionar o item.');
        setItems((prev) => [...prev, data]);
    }

    function enviar() {
        adicionar(texto, qtdNova, categoriaPara(texto, catNova));
        setTexto('');
        setQtdNova(1);
    }

    async function limparComprados() {
        const antes = items;
        setItems((prev) =>
            prev.filter((i) => !(i.list_id === listaId && i.done))
        );
        const { error } = await supabase
            .from('shopping_items')
            .delete()
            .eq('list_id', listaId)
            .eq('done', true);
        if (error) {
            setErro('Não foi possível limpar.');
            setItems(antes);
        }
    }

    async function finalizarCompra() {
        const total = lerValor(totalCompra);
        if (!total || total <= 0)
            return setErro('Informe o valor total da compra (ex: 235,90).');
        setErro('');
        const { error } = await supabase
            .from('grocery_trips')
            .insert({
                list_id: listaId,
                total,
                store: lojaCompra.trim() || null,
                items_count: comprados.length,
                trip_date: fmt(new Date()),
            });
        if (error)
            return setErro(
                'Não foi possível registrar a compra. Rode o SQL da rodada 2 no Supabase.'
            );
        if (limparAoFinalizar) await limparComprados();
        setFechando(false);
        setTotalCompra('');
        setLojaCompra('');
    }

    // ---------- atalhos ----------
    async function salvarAtalho() {
        const name = texto.trim();
        if (!name || !listaId) return;
        const { data, error } = await supabase
            .from('shopping_defaults')
            .insert({
                name,
                list_id: listaId,
                category: agrupar ? catNova : null,
            })
            .select()
            .single();
        if (error)
            return setErro('Esse atalho já existe ou não pôde ser salvo.');
        setDefaults((prev) =>
            [...prev, data].sort((a, b) => a.name.localeCompare(b.name))
        );
    }

    async function removerAtalho(id) {
        setDefaults((prev) => prev.filter((d) => d.id !== id));
        await supabase.from('shopping_defaults').delete().eq('id', id);
    }

    // ---------- listas ----------
    async function criarLista() {
        const name = (novaLista || '').trim();
        if (!name) return;
        const { data, error } = await supabase
            .from('shopping_lists')
            .insert({ name, icon: '📝', position: lists.length })
            .select()
            .single();
        if (error) return setErro('Não foi possível criar a lista.');
        setLists((prev) => [...prev, data]);
        setNovaLista(null);
        escolher(data.id);
    }

    async function atualizarLista(campos) {
        const antes = lista;
        setLists((prev) =>
            prev.map((l) => (l.id === antes.id ? { ...l, ...campos } : l))
        );
        const { error } = await supabase
            .from('shopping_lists')
            .update(campos)
            .eq('id', antes.id);
        if (error) {
            setErro('Não foi possível salvar a lista.');
            setLists((prev) =>
                prev.map((l) => (l.id === antes.id ? antes : l))
            );
        }
    }

    async function excluirLista() {
        if (!confirm(`Excluir a lista "${lista.name}" e todos os itens dela?`))
            return;
        const id = lista.id;
        const resto = lists.filter((l) => l.id !== id);
        setLists(resto);
        setItems((prev) => prev.filter((i) => i.list_id !== id));
        setDefaults((prev) => prev.filter((d) => d.list_id !== id));
        escolher(resto[0]?.id ?? null);
        await supabase.from('shopping_lists').delete().eq('id', id);
    }

    const podeSalvarAtalho =
        texto.trim() && !defaultsL.some((d) => igual(d.name, texto));

    const renderLinha = (i) => (
        <Linha
            key={i.id}
            item={i}
            onToggle={alternar}
            onQtd={mudarQtd}
            editando={editando}
            agrupar={agrupar}
            onCategoria={(it, c) => atualizar(it.id, { category: c })}
        />
    );

    return (
        <div>
            <div className='flex items-end justify-between mb-4'>
                <h1 className='text-2xl font-bold'>🛒 Compras</h1>
                {lista && (
                    <span className='text-sm text-muted'>
                        {pendentes.length}{' '}
                        {pendentes.length === 1 ? 'pendente' : 'pendentes'}
                    </span>
                )}
            </div>

            {/* abas das listas */}
            <div className='flex flex-wrap gap-2 mb-4'>
                {lists.map((l) => {
                    const n = items.filter(
                        (i) => i.list_id === l.id && !i.done
                    ).length;
                    return (
                        <button
                            key={l.id}
                            onClick={() => escolher(l.id)}
                            className={`shrink-0 flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium ${
                                l.id === listaId
                                    ? 'border-transparent bg-accent text-on-accent'
                                    : 'border-line bg-card'
                            }`}
                        >
                            <span>{l.icon}</span>
                            {l.name}
                            {n > 0 && (
                                <span
                                    className={`ml-0.5 rounded-full px-1.5 text-xs ${
                                        l.id === listaId
                                            ? 'bg-white/25'
                                            : 'bg-accent-soft text-accent'
                                    }`}
                                >
                                    {n}
                                </span>
                            )}
                        </button>
                    );
                })}
                <button
                    onClick={() => setNovaLista(novaLista === null ? '' : null)}
                    className='shrink-0 rounded-full border border-dashed border-line px-4 py-2 text-sm text-muted'
                >
                    ＋ Lista
                </button>
            </div>

            {novaLista !== null && (
                <div className='flex gap-2 mb-4'>
                    <input
                        autoFocus
                        className='flex-1 min-w-0 rounded-xl border border-line bg-card px-4 py-3'
                        placeholder='Nome da nova lista (ex: Viagem)'
                        value={novaLista}
                        onChange={(e) => setNovaLista(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && criarLista()}
                    />
                    <button
                        className='rounded-xl bg-accent text-on-accent font-semibold px-5'
                        onClick={criarLista}
                    >
                        Criar
                    </button>
                </div>
            )}

            {erro && (
                <div className='mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger'>
                    {erro}
                </div>
            )}

            {!lista && !carregando && (
                <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                    Nenhuma lista ainda. Toque em “＋ Lista” para criar a
                    primeira.
                </p>
            )}

            {lista && (
                <>
                    <div className='flex items-center justify-between mb-3 text-sm'>
                        <button
                            className='text-muted'
                            onClick={() => setAjustes(!ajustes)}
                        >
                            ⚙ Ajustes da lista
                        </button>
                        <button
                            className='text-accent'
                            onClick={() => setEditando(!editando)}
                        >
                            {editando ? 'Concluir edição' : 'Editar'}
                        </button>
                    </div>

                    {ajustes && (
                        <div
                            key={lista.id}
                            className='rounded-2xl border border-line bg-card p-4 mb-5 grid gap-3'
                        >
                            <div className='flex gap-2'>
                                <input
                                    className='w-16 rounded-xl border border-line bg-page px-2 py-2 text-center text-xl'
                                    defaultValue={lista.icon}
                                    maxLength={4}
                                    aria-label='Ícone (emoji)'
                                    onBlur={(e) =>
                                        e.target.value.trim() &&
                                        atualizarLista({
                                            icon: e.target.value.trim(),
                                        })
                                    }
                                />
                                <input
                                    className='flex-1 min-w-0 rounded-xl border border-line bg-page px-3 py-2'
                                    defaultValue={lista.name}
                                    aria-label='Nome da lista'
                                    onBlur={(e) =>
                                        e.target.value.trim() &&
                                        atualizarLista({
                                            name: e.target.value.trim(),
                                        })
                                    }
                                />
                            </div>
                            <label className='flex items-center gap-3 text-sm'>
                                <input
                                    type='checkbox'
                                    className='size-5'
                                    checked={agrupar}
                                    onChange={(e) =>
                                        atualizarLista({
                                            group_by_category: e.target.checked,
                                        })
                                    }
                                />
                                Agrupar itens por seção (hortifruti, padaria...)
                            </label>
                            <button
                                className='text-sm text-danger text-left'
                                onClick={excluirLista}
                            >
                                Excluir esta lista
                            </button>
                        </div>
                    )}

                    <div className='flex gap-2'>
                        <input
                            className='flex-1 min-w-0 rounded-xl border border-line bg-card px-4 py-3'
                            placeholder='Adicionar item...'
                            value={texto}
                            onChange={(e) => setTexto(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && enviar()}
                        />
                        <Stepper
                            valor={qtdNova}
                            onMenos={() =>
                                setQtdNova((q) => Math.max(1, q - 1))
                            }
                            onMais={() => setQtdNova((q) => q + 1)}
                        />
                    </div>
                    {agrupar && (
                        <SelectSecao
                            value={catNova}
                            onChange={setCatNova}
                            className='w-full mt-2'
                        />
                    )}
                    <button
                        className='w-full mt-2 rounded-xl bg-accent text-on-accent font-semibold py-3'
                        onClick={enviar}
                    >
                        Adicionar{qtdNova > 1 ? ` (×${qtdNova})` : ''}
                    </button>
                    <div className='h-6 mt-1'>
                        {podeSalvarAtalho && (
                            <button
                                className='text-sm text-accent'
                                onClick={salvarAtalho}
                            >
                                + salvar “{texto.trim()}” como atalho
                            </button>
                        )}
                    </div>

                    <h2 className='mt-2 mb-2 text-sm font-semibold text-muted uppercase tracking-wide'>
                        Atalhos
                    </h2>
                    <div className='flex flex-wrap gap-2 mb-8'>
                        {defaultsL.map((d) => {
                            const naLista = pendentes.find((i) =>
                                igual(i.name, d.name)
                            );
                            const qtd = naLista?.quantity ?? 1;
                            return editando ? (
                                <button
                                    key={d.id}
                                    onClick={() => removerAtalho(d.id)}
                                    className='rounded-full border border-danger/50 px-3 py-1.5 text-sm text-danger'
                                >
                                    ✕ {d.name}
                                </button>
                            ) : (
                                <button
                                    key={d.id}
                                    onClick={() =>
                                        adicionar(d.name, 1, d.category)
                                    }
                                    className={`rounded-full border px-3 py-1.5 text-sm ${
                                        naLista
                                            ? 'border-transparent bg-accent-soft text-accent'
                                            : 'border-line bg-card hover:border-accent'
                                    }`}
                                >
                                    {naLista ? '✓' : '+'} {d.name}
                                    {naLista && qtd > 1 ? ` ×${qtd}` : ''}
                                </button>
                            );
                        })}
                        {!carregando && defaultsL.length === 0 && (
                            <p className='text-sm text-muted'>
                                Digite um item e salve como atalho.
                            </p>
                        )}
                    </div>

                    <h2 className='text-sm font-semibold text-muted uppercase tracking-wide mb-2'>
                        Para comprar
                    </h2>

                    {agrupar ? (
                        <div className='mb-4'>
                            {grupos.map((g) => (
                                <div key={g.c} className='mb-4'>
                                    <h3 className='text-xs font-semibold text-muted mb-1.5'>
                                        {ICONE[g.c]} {g.c} · {g.itens.length}
                                    </h3>
                                    <ul className='grid gap-2'>
                                        {g.itens.map(renderLinha)}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <ul className='grid gap-2 mb-4'>
                            {pendentes.map(renderLinha)}
                        </ul>
                    )}

                    {!carregando && pendentes.length === 0 && (
                        <p className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted mb-4'>
                            {comprados.length > 0
                                ? 'Tudo comprado 🎉'
                                : 'Lista vazia. Toque nos atalhos acima.'}
                        </p>
                    )}
                    {carregando && (
                        <p className='text-muted text-sm mb-4'>Carregando...</p>
                    )}

                    {comprados.length > 0 && (
                        <>
                            <div className='flex items-center justify-between mt-4 mb-2'>
                                <h2 className='text-sm font-semibold text-muted uppercase tracking-wide'>
                                    Comprados ({comprados.length})
                                </h2>
                                <button
                                    className='text-sm text-danger'
                                    onClick={limparComprados}
                                >
                                    Limpar
                                </button>
                            </div>
                            <ul className='grid gap-2'>
                                {comprados.map(renderLinha)}
                            </ul>

                            {!fechando ? (
                                <button
                                    className='w-full mt-4 rounded-xl border border-accent text-accent font-semibold py-3'
                                    onClick={() => setFechando(true)}
                                >
                                    🧾 Finalizar compra
                                </button>
                            ) : (
                                <div className='mt-4 rounded-2xl border border-line bg-card p-4 grid gap-3'>
                                    <h3 className='font-semibold'>
                                        Quanto deu a compra?
                                    </h3>
                                    <input
                                        autoFocus
                                        inputMode='decimal'
                                        className='rounded-xl border border-line bg-page px-4 py-3'
                                        placeholder='Total em R$ (ex: 235,90)'
                                        value={totalCompra}
                                        onChange={(e) =>
                                            setTotalCompra(e.target.value)
                                        }
                                        onKeyDown={(e) =>
                                            e.key === 'Enter' &&
                                            finalizarCompra()
                                        }
                                    />
                                    <input
                                        className='rounded-xl border border-line bg-page px-4 py-3'
                                        placeholder='Mercado (opcional)'
                                        value={lojaCompra}
                                        onChange={(e) =>
                                            setLojaCompra(e.target.value)
                                        }
                                    />
                                    <label className='flex items-center gap-3 text-sm'>
                                        <input
                                            type='checkbox'
                                            className='size-5'
                                            checked={limparAoFinalizar}
                                            onChange={(e) =>
                                                setLimparAoFinalizar(
                                                    e.target.checked
                                                )
                                            }
                                        />
                                        Limpar os itens comprados da lista
                                    </label>
                                    <div className='flex gap-2'>
                                        <button
                                            className='flex-1 rounded-xl border border-line py-3'
                                            onClick={() => setFechando(false)}
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            className='flex-1 rounded-xl bg-accent text-on-accent font-semibold py-3'
                                            onClick={finalizarCompra}
                                        >
                                            Salvar
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
