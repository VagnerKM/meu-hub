import ical from 'node-ical';

// Configure no .env.local: CAL_A_NAME / CAL_A_URL, CAL_B_NAME / CAL_B_URL (até D)
const CHAVES = ['A', 'B', 'C', 'D'];
const TTL = 5 * 60 * 1000; // 5 min de cache em memória
const cache = new Map();

async function carregar(url) {
    const u = url.replace(/^webcal:\/\//i, 'https://');
    const c = cache.get(u);
    if (c && Date.now() - c.t < TTL) return c.data;
    const data = await ical.async.fromURL(u);
    cache.set(u, { t: Date.now(), data });
    return data;
}

const texto = (v) => (v && typeof v === 'object' ? v.val : v) || '';

function expandir(ev, from, to) {
    if (typeof ical.expandRecurringEvent === 'function') {
        return ical
            .expandRecurringEvent(ev, {
                from,
                to,
                includeOverrides: true,
                excludeExdates: true,
                expandOngoing: true,
            })
            .map((o) => ({
                start: o.start,
                end: o.end,
                title: texto(o.summary ?? ev.summary),
                location: texto(ev.location),
                allDay: !!o.isFullDay,
            }));
    }

    // Alternativa simples para versões antigas do node-ical
    const dur = ev.end && ev.start ? ev.end - ev.start : 0;
    const allDay = ev.datetype === 'date';
    const base = {
        title: texto(ev.summary),
        location: texto(ev.location),
        allDay,
    };
    if (ev.rrule) {
        return ev.rrule
            .between(from, to, true)
            .map((d) => ({
                ...base,
                start: d,
                end: new Date(d.getTime() + dur),
            }));
    }
    return [{ ...base, start: ev.start, end: ev.end || ev.start }];
}

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const from = new Date(searchParams.get('from'));
    const to = new Date(searchParams.get('to'));
    if (isNaN(from) || isNaN(to)) {
        return Response.json(
            { error: 'Parâmetros from/to inválidos' },
            { status: 400 }
        );
    }

    const fontes = [];
    const eventos = [];

    for (const k of CHAVES) {
        const url = process.env[`CAL_${k}_URL`];
        if (!url) continue;
        const idx = fontes.length;
        const nome = process.env[`CAL_${k}_NAME`] || `Agenda ${k}`;
        const fonte = {
            idx,
            nome,
            dono: process.env[`CAL_${k}_OWNER`] || null,
            erro: false,
        };
        fontes.push(fonte);

        try {
            const data = await carregar(url);
            for (const v of Object.values(data)) {
                if (v.type !== 'VEVENT' || !v.start) continue;
                for (const o of expandir(v, from, to)) {
                    const start = new Date(o.start);
                    const end = new Date(o.end || o.start);
                    if (!(start < to && end >= from)) continue;
                    eventos.push({
                        id: `${idx}-${v.uid}-${start.getTime()}`,
                        fonte: idx,
                        title: o.title || '(sem título)',
                        location: o.location,
                        allDay: o.allDay,
                        start: start.toISOString(),
                        end: end.toISOString(),
                    });
                }
            }
        } catch (e) {
            console.error(`Falha ao ler agenda ${nome}:`, e.message);
            fonte.erro = true;
        }
    }

    eventos.sort((a, b) => new Date(a.start) - new Date(b.start));
    return Response.json({ fontes, eventos });
}
