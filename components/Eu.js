'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const Ctx = createContext({
    membros: [],
    eu: null,
    setEu: () => {},
    pronto: false,
});
export const useEu = () => useContext(Ctx);

export default function EuProvider({ children }) {
    const [membros, setMembros] = useState([]);
    const [euId, setEuId] = useState(null);
    const [pronto, setPronto] = useState(false);

    useEffect(() => {
        (async () => {
            const { data } = await supabase
                .from('household_members')
                .select('*')
                .order('position');
            setMembros(data || []);
            try {
                setEuId(localStorage.getItem('hub:eu'));
            } catch {}
            setPronto(true);
        })();
    }, []);

    function setEu(id) {
        setEuId(id);
        try {
            if (id) localStorage.setItem('hub:eu', id);
            else localStorage.removeItem('hub:eu');
        } catch {}
    }

    const eu = membros.find((m) => m.id === euId) || null;
    const precisaEscolher = pronto && membros.length > 0 && !eu;

    return (
        <Ctx.Provider value={{ membros, eu, setEu, pronto }}>
            {children}
            {precisaEscolher && (
                <div className='fixed inset-0 z-50 grid place-items-center bg-black/60 p-6'>
                    <div className='w-full max-w-sm rounded-2xl border border-line bg-card p-6'>
                        <h2 className='text-xl font-bold mb-1'>Quem é você?</h2>
                        <p className='text-sm text-muted mb-4'>
                            Isso fica guardado só neste aparelho. Dá para trocar
                            depois na tela inicial.
                        </p>
                        <div className='grid gap-2'>
                            {membros.map((m) => (
                                <button
                                    key={m.id}
                                    onClick={() => setEu(m.id)}
                                    className='rounded-xl border border-line px-4 py-3 text-left font-medium hover:border-accent'
                                >
                                    👤 {m.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </Ctx.Provider>
    );
}
