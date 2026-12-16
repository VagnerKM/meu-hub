import { fmt } from '@/lib/dates';

export const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const NOMES = [
    'Domingo',
    'Segunda',
    'Terça',
    'Quarta',
    'Quinta',
    'Sexta',
    'Sábado',
];
export const CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const TODOS = [0, 1, 2, 3, 4, 5, 6];
export const UTEIS = [1, 2, 3, 4, 5];
export const FIM_SEMANA = [0, 6];

export const diasDe = (h) => (h.days && h.days.length ? h.days : TODOS);
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function resumo(days) {
    if (igual(days, TODOS)) return 'Todos os dias';
    if (igual(days, UTEIS)) return 'Dias úteis';
    if (igual(days, FIM_SEMANA)) return 'Fins de semana';
    return days.map((d) => CURTOS[d]).join(', ');
}

// "2026-12-15" -> Date local
export function paraData(s) {
    const [a, m, d] = s.split('-').map(Number);
    return new Date(a, m - 1, d);
}

export function criadoEm(h) {
    return h.created_at ? fmt(new Date(h.created_at)) : '0000-00-00';
}

export function pausadoEm(h, dia, pauses) {
    return pauses.some(
        (p) =>
            p.habit_id === h.id &&
            p.start_day <= dia &&
            (!p.end_day || p.end_day >= dia)
    );
}

/**
 * Estado de um hábito em um dia. ctx = { logs: Set("id|dia"), pauses: [], hoje: "YYYY-MM-DD" }
 * feito | perdido | pendente (hoje) | futuro | fora (dia não programado) | pausado | antes (antes de criar o hábito)
 */
export function estadoDia(h, dia, ctx) {
    if (ctx.logs.has(`${h.id}|${dia}`)) return 'feito';
    if (dia > ctx.hoje) return 'futuro';
    if (!diasDe(h).includes(paraData(dia).getDay())) return 'fora';
    if (pausadoEm(h, dia, ctx.pauses)) return 'pausado';
    if (dia < criadoEm(h)) return 'antes';
    if (dia === ctx.hoje) return 'pendente';
    return 'perdido';
}

// Só um dia "perdido" quebra a sequência. Dias fora da programação, pausados e hoje pendente não quebram.
export function sequenciaAtual(h, strs, ctx) {
    let n = 0;
    for (let i = strs.length - 1; i >= 0; i--) {
        const e = estadoDia(h, strs[i], ctx);
        if (e === 'feito') n++;
        else if (e === 'perdido') break;
    }
    return n;
}

export function melhorSequencia(h, strs, ctx) {
    let melhor = 0;
    let atual = 0;
    for (const dia of strs) {
        const e = estadoDia(h, dia, ctx);
        if (e === 'feito') {
            atual++;
            if (atual > melhor) melhor = atual;
        } else if (e === 'perdido') atual = 0;
    }
    return melhor;
}

export function taxa(h, strs, ctx) {
    let feitos = 0;
    let perdidos = 0;
    for (const dia of strs) {
        const e = estadoDia(h, dia, ctx);
        if (e === 'feito') feitos++;
        else if (e === 'perdido') perdidos++;
    }
    const total = feitos + perdidos;
    return {
        feitos,
        perdidos,
        total,
        pct: total ? Math.round((feitos / total) * 100) : null,
    };
}
