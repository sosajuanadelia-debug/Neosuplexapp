import { getSupabaseClient, mapProductoFromDb, mapProductoToDb } from '../../lib/supabase.js';
import { requireAdmin } from '../../lib/auth.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

    try {
        if (req.method === 'GET') {
            const supabase = getSupabaseClient();
            let query = supabase
                .from('productos')
                .select('*')
                .order('id', { ascending: true });

            if (req.query?.categoria && req.query.categoria !== 'Todos') {
                query = query.ilike('categoria', `%${req.query.categoria}%`);
            }
            if (req.query?.destacado === 'true') {
                query = query.eq('destacado', true);
            }
            if (req.query?.q) {
                query = query.ilike('nombre', `%${req.query.q}%`);
            }

            const { data, error } = await query;
            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

            return res.status(200).json((data || []).map(mapProductoFromDb));
        }

        if (req.method === 'POST') {
            if (!requireAdmin(req, res)) return;

            const body = await readJsonBody(req);
            const { data: payload, error: validationError } = mapProductoToDb(body);
            if (validationError) {
                return res.status(400).json({ error: validationError });
            }

            const supabase = getSupabaseClient();
            const { data, error } = await supabase
                .from('productos')
                .insert(payload)
                .select('*')
                .single();

            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

            return res.status(201).json(mapProductoFromDb(data));
        }

        return res.status(405).json({ error: 'Método no permitido.' });
    } catch (error) {
        return handleError(res, error);
    }
}
