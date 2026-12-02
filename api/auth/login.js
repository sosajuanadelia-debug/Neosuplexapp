import { createSessionToken, validateAdminCredentials } from '../../lib/auth.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'POST,OPTIONS')) return;
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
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

        // Acceso cliente básico (sin privilegios de administración)
        const token = createSessionToken({ email, role: 'cliente' });
        return res.status(200).json({
            ok: true,
            role: 'cliente',
            email,
            token
        });
    } catch (error) {
        return handleError(res, error);
    }
}
