import { getSupabaseClient } from '../lib/supabase.js';
import { applyCors } from '../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const supabase = getSupabaseClient();
        const { count, error } = await supabase
            .from('productos')
            .select('*', { count: 'exact', head: true });

        if (error) {
            return res.status(503).json({
                ok: false,
                database: 'error',
                message: error.message
            });
        }

        return res.status(200).json({
            ok: true,
            database: 'connected',
            productosCount: count ?? 0,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        return res.status(err.statusCode || 503).json({
            ok: false,
            database: 'not_configured',
            message: err.message
        });
    }
}
