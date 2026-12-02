import { getSupabaseClient } from '../../lib/supabase.js';
import { requireAdmin } from '../../lib/auth.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

const ESTADOS_VALIDOS = new Set(['pendiente', 'confirmado', 'enviado', 'cancelado']);

export default async function handler(req, res) {
    if (applyCors(req, res, 'PATCH,OPTIONS')) return;
    if (req.method !== 'PATCH') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    if (!requireAdmin(req, res)) return;

    const id = Number.parseInt(req.query?.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID de pedido inválido.' });
    }

    try {
        const body = await readJsonBody(req);
        const estado = String(body.estado || '').trim().toLowerCase();
        if (!ESTADOS_VALIDOS.has(estado)) {
            return res.status(400).json({ error: 'Estado de pedido inválido.' });
        }

        const supabase = getSupabaseClient();
        const { data, error } = await supabase
            .from('pedidos')
            .update({ estado })
            .eq('id', id)
            .select('*')
            .maybeSingle();

        if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
        if (!data) return res.status(404).json({ error: 'Pedido no encontrado.' });

        return res.status(200).json(data);
    } catch (error) {
        return handleError(res, error);
    }
}
