import { applyCors } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
    const supabasePublishableKey = (
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        ''
    ).trim();

    if (!supabaseUrl || !supabasePublishableKey || supabaseUrl.includes('TU-PROYECTO')) {
        return res.status(503).json({
            configured: false,
            error: 'Falta configurar SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en las variables de entorno.'
        });
    }

    return res.status(200).json({
        configured: true,
        supabaseUrl,
        supabasePublishableKey
    });
}
