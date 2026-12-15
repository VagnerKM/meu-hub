// Funções de data. Chame apenas dentro de useEffect/handlers
// (evita erro de hidratação e de "Cache Components" no Next 16).

export function fmt(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${dia}`;
}

export function ultimosDias(n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        out.push(d);
    }
    return out;
}

export function dataExtenso(d) {
    const t = new Intl.DateTimeFormat('pt-BR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    }).format(d);
    return t.charAt(0).toUpperCase() + t.slice(1);
}

export function saudacao(d) {
    const h = d.getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
}
