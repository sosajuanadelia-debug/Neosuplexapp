import { getSupabaseClient, mapProductoFromDb, mapProductoToDb } from '../../lib/supabase.js';
import { requireAdmin } from '../../lib/auth.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,PUT,DELETE,OPTIONS')) return;

    const id = Number.parseInt(req.query?.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'ID de producto inválido.' });
    }

    try {
        if (req.method === 'GET') {
            const supabase = getSupabaseClient();
            const { data, error } = await supabase
                .from('productos')
                .select('*')
                .eq('id', id)
                .maybeSingle();

            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
            if (!data) return res.status(404).json({ error: 'Producto no encontrado.' });

            return res.status(200).json(mapProductoFromDb(data));
        }

        if (req.method === 'PUT') {
            if (!requireAdmin(req, res)) return;

            const body = await readJsonBody(req);
            const { data: payload, error: validationError } = mapProductoToDb(body);
            if (validationError) {
                return res.status(400).json({ error: validationError });
            }

            const supabase = getSupabaseClient();
            const { data, error } = await supabase
                .from('productos')
                .update(payload)
                .eq('id', id)
                .select('*')
                .maybeSingle();

            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
            if (!data) return res.status(404).json({ error: 'Producto no encontrado.' });

            return res.status(200).json(mapProductoFromDb(data));
        }

        if (req.method === 'DELETE') {
            if (!requireAdmin(req, res)) return;

            const supabase = getSupabaseClient();
            const { data, error } = await supabase
                .from('productos')
                .delete()
                .eq('id', id)
                .select('id')
                .maybeSingle();

            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });
            if (!data) return res.status(404).json({ error: 'Producto no encontrado.' });

            return res.status(200).json({ ok: true, id: Number(data.id) });
        }

        return res.status(405).json({ error: 'Método no permitido.' });
    } catch (error) {
        return handleError(res, error);
    }
}
