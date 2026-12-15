import { getBearerToken, verifySessionToken } from '../../lib/auth.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { applyCors, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const token = getBearerToken(req);
        if (!token) {
            return res.status(401).json({ authenticated: false });
        }

        // 1. Verificar si es token HMAC de proveedor
        const adminSession = verifySessionToken(token);
        if (adminSession) {
            return res.status(200).json({
                authenticated: true,
                email: adminSession.email,
                role: adminSession.role
            });
        }

        // 2. Verificar si es JWT válido de Supabase Auth (Google o Email/Contraseña)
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
    } catch (error) {
        return handleError(res, error);
    }
}
