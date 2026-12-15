import {
    createSessionToken,
    getBearerToken,
    validateAdminCredentials,
    verifySessionToken
} from '../../lib/auth.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

    const action = String(req.query?.action || '').trim().toLowerCase();

    try {
        // GET /api/auth/config
        if (action === 'config') {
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

        // POST /api/auth/login
        if (action === 'login') {
            if (req.method !== 'POST') {
                return res.status(405).json({ error: 'Método no permitido.' });
            }

            const body = await readJsonBody(req);
            const email = String(body.email || '').trim().toLowerCase();
            const password = String(body.password || '');

            if (!email || !password) {
                return res.status(400).json({ error: 'Ingresa correo electrónico y contraseña.' });
            }

            const adminEmail = (process.env.ADMIN_EMAIL || 'proveedor@neosuplex.com').trim().toLowerCase();

            if (email === adminEmail) {
                if (!validateAdminCredentials(email, password)) {
                    return res.status(401).json({ error: 'Credenciales de proveedor incorrectas.' });
                }

                const token = createSessionToken({ email, role: 'proveedor' });
                return res.status(200).json({
                    ok: true,
                    role: 'proveedor',
                    email,
                    token
                });
            }

            return res.status(401).json({
                ok: false,
                useSupabaseAuth: true,
                error: 'Credenciales inválidas.'
            });
        }

        // GET /api/auth/verify
        if (action === 'verify') {
            if (req.method !== 'GET') {
                return res.status(405).json({ error: 'Método no permitido.' });
            }

            const token = getBearerToken(req);
            if (!token) {
                return res.status(401).json({ authenticated: false });
            }

            const adminSession = verifySessionToken(token);
            if (adminSession) {
                return res.status(200).json({
                    authenticated: true,
                    email: adminSession.email,
                    role: adminSession.role
                });
            }

            const supabase = getSupabaseClient();
            const { data, error } = await supabase.auth.getUser(token);
            if (error || !data?.user) {
                return res.status(401).json({ authenticated: false });
            }

            const user = data.user;
            const meta = user.user_metadata || {};
            const fullName = meta.full_name || meta.name || '';
            const nombre = meta.nombre || meta.given_name || fullName.split(' ')[0] || '';
            const apellido = meta.apellido || meta.family_name || fullName.split(' ').slice(1).join(' ') || '';

            return res.status(200).json({
                authenticated: true,
                userId: user.id,
                email: user.email,
                role: 'cliente',
                nombre,
                apellido,
                avatarUrl: meta.avatar_url || meta.picture || ''
            });
        }

        return res.status(404).json({ error: 'Ruta de autenticación no encontrada.' });
    } catch (error) {
        return handleError(res, error);
    }
}
