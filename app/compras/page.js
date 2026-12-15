'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

function Stepper({ valor, onMenos, onMais, lixeira = false }) {
    return (
        <div className='flex items-center gap-1 shrink-0'>
            <button
                type='button'
                onClick={onMenos}
                aria-label={lixeira ? 'Remover item' : 'Diminuir quantidade'}
                className='grid place-items-center size-8 rounded-lg border border-line bg-page leading-none'
            >
                <span className={lixeira ? 'text-sm' : 'text-lg'}>
                    {lixeira ? '🗑' : '−'}
                </span>
            </button>
            <span className='w-7 text-center font-semibold tabular-nums'>
                {valor}
            </span>
            <button
                type='button'
                onClick={onMais}
                aria-label='Aumentar quantidade'
                className='grid place-items-center size-8 rounded-lg border border-line bg-page text-lg leading-none'
            >
                +
            </button>
        </div>
    );
}

function Linha({ item, onToggle, onQtd }) {
    const qtd = item.quantity ?? 1;
    return (
        <li className='flex items-center gap-2 rounded-xl border border-line bg-card pl-4 pr-2 py-2'>
            <button
                onClick={() => onToggle(item)}
                className='flex flex-1 min-w-0 items-center gap-3 text-left py-1'
            >
                <span
                    className={`grid place-items-center size-6 shrink-0 rounded-full border-2 text-xs ${
                        item.done ? 'bg-ok border-ok text-white' : 'border-line'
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
        </li>
    );
}

export default function Compras() {
    const [items, setItems] = useState([]);
    const [defaults, setDefaults] = useState([]);
    const [texto, setTexto] = useState('');
    const [qtdNova, setQtdNova] = useState(1);
    const [editando, setEditando] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState('');

    useEffect(() => {
        (async () => {
            const [a, b] = await Promise.all([
                supabase.from('shopping_items').select('*').order('created_at'),
                supabase.from('shopping_defaults').select('*').order('name'),
            ]);
            if (a.error || b.error)
                setErro('Não foi possível carregar os dados.');
            setItems(a.data || []);
            setDefaults(b.data || []);
            setCarregando(false);
        })();
    }, []);

    const pendentes = items.filter((i) => !i.done);
    const comprados = items.filter((i) => i.done);
    const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

    // atualiza na tela na hora e desfaz se o banco recusar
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

    async function adicionar(nome, qtd = 1) {
        const name = nome.trim();
        if (!name) return;
        setErro('');

        // já está na lista: soma a quantidade
        const pend = pendentes.find((i) => igual(i.name, name));
        if (pend)
            return atualizar(pend.id, { quantity: (pend.quantity ?? 1) + qtd });

        // já foi comprado: volta para a lista com a nova quantidade
        const comp = comprados.find((i) => igual(i.name, name));
        if (comp) return atualizar(comp.id, { done: false, quantity: qtd });

        const { data, error } = await supabase
            .from('shopping_items')
            .insert({ name, quantity: qtd })
            .select()
            .single();
        if (error) return setErro('Não foi possível adicionar o item.');
        setItems((prev) => [...prev, data]);
    }

    function enviar() {
        adicionar(texto, qtdNova);
        setTexto('');
        setQtdNova(1);
    }

    async function limparComprados() {
        const antes = items;
        setItems((prev) => prev.filter((i) => !i.done));
        const { error } = await supabase
            .from('shopping_items')
            .delete()
            .eq('done', true);
        if (error) {
            setErro('Não foi possível limpar.');
            setItems(antes);
        }
    }

    async function salvarAtalho() {
        const name = texto.trim();
        if (!name) return;
        const { data, error } = await supabase
            .from('shopping_defaults')
            .insert({ name })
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

    const podeSalvarAtalho =
        texto.trim() && !defaults.some((d) => igual(d.name, texto));

    return (
        <div>
            <div className='flex items-end justify-between mb-5'>
                <h1 className='text-2xl font-bold'>🛒 Compras</h1>
                <span className='text-sm text-muted'>
                    {pendentes.length}{' '}
                    {pendentes.length === 1 ? 'pendente' : 'pendentes'}
                </span>
            </div>

            {erro && (
                <div className='mb-4 rounded-xl border border-danger/40 bg-card px-4 py-3 text-sm text-danger'>
                    {erro}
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
                    onMenos={() => setQtdNova((q) => Math.max(1, q - 1))}
                    onMais={() => setQtdNova((q) => q + 1)}
                />
            </div>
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

            <div className='flex items-center justify-between mt-2 mb-2'>
                <h2 className='text-sm font-semibold text-muted uppercase tracking-wide'>
                    Atalhos
                </h2>
                <button
                    className='text-sm text-accent'
                    onClick={() => setEditando(!editando)}
                >
                    {editando ? 'Concluir' : 'Editar'}
                </button>
            </div>
            <div className='flex flex-wrap gap-2 mb-8'>
                {defaults.map((d) => {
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
                            onClick={() => adicionar(d.name, 1)}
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
                {!carregando && defaults.length === 0 && (
                    <p className='text-sm text-muted'>
                        Digite um item e salve como atalho.
                    </p>
                )}
            </div>

            <h2 className='text-sm font-semibold text-muted uppercase tracking-wide mb-2'>
                Para comprar
            </h2>
            <ul className='grid gap-2 mb-8'>
                {pendentes.map((i) => (
                    <Linha
                        key={i.id}
                        item={i}
                        onToggle={alternar}
                        onQtd={mudarQtd}
                    />
                ))}
                {!carregando && pendentes.length === 0 && (
                    <li className='rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted'>
                        {comprados.length > 0
                            ? 'Tudo comprado 🎉'
                            : 'Lista vazia. Toque nos atalhos acima.'}
                    </li>
                )}
                {carregando && (
                    <li className='text-muted text-sm'>Carregando...</li>
                )}
            </ul>

            {comprados.length > 0 && (
                <>
                    <div className='flex items-center justify-between mb-2'>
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
                        {comprados.map((i) => (
                            <Linha
                                key={i.id}
                                item={i}
                                onToggle={alternar}
                                onQtd={mudarQtd}
                            />
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
