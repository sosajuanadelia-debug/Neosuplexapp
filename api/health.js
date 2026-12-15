import { getSupabaseClient } from '../lib/supabase.js';
import { isEmailConfigured } from '../lib/email.js';
import { applyCors } from '../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    const mpToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
    const mpLink = (process.env.MERCADOPAGO_TEST_LINK || '').trim();
    const mpConfigured = Boolean(
        (mpToken && !mpToken.includes('pega-aqui')) ||
        (mpLink && /^https?:\/\//i.test(mpLink) && !mpLink.includes('TU-PREF-ID'))
    );

    const n8nUrl = (process.env.N8N_CHAT_WEBHOOK_URL || process.env.N8N_WEBHOOK_BASE_URL || '').trim();
    const n8nConfigured = Boolean(
        n8nUrl && /^https?:\/\//i.test(n8nUrl) && !n8nUrl.includes('tu-instancia-n8n') && !n8nUrl.includes('tu-n8n')
    );

    const emailConfigured = isEmailConfigured();
    const authPublicConfigured = Boolean(
        (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
    );

    try {
        const supabase = getSupabaseClient();
        const { count, error } = await supabase
            .from('productos')
            .select('*', { count: 'exact', head: true });

        if (error) {
            return res.status(503).json({
                ok: false,
                database: 'error',
                mercadopago: mpConfigured ? 'configured' : 'not_configured',
                n8nChat: n8nConfigured ? 'configured' : 'not_configured',
                email: emailConfigured ? 'configured' : 'not_configured',
                authPublic: authPublicConfigured ? 'configured' : 'not_configured',
                message: error.message
            });
        }

        return res.status(200).json({
            ok: true,
            database: 'connected',
            mercadopago: mpConfigured ? 'configured' : 'not_configured',
            n8nChat: n8nConfigured ? 'configured' : 'not_configured',
            email: emailConfigured ? 'configured' : 'not_configured',
            authPublic: authPublicConfigured ? 'configured' : 'not_configured',
            productosCount: count ?? 0,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        return res.status(err.statusCode || 503).json({
            ok: false,
            database: 'not_configured',
            mercadopago: mpConfigured ? 'configured' : 'not_configured',
            n8nChat: n8nConfigured ? 'configured' : 'not_configured',
            email: emailConfigured ? 'configured' : 'not_configured',
            authPublic: authPublicConfigured ? 'configured' : 'not_configured',
            message: err.message
        });
    }
}
