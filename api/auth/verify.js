import { getBearerToken, verifySessionToken } from '../../lib/auth.js';
import { applyCors, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const token = getBearerToken(req);
        const session = verifySessionToken(token);
        if (!session) {
            return res.status(401).json({ authenticated: false });
        }

        return res.status(200).json({
            authenticated: true,
            email: session.email,
            role: session.role
        });
    } catch (error) {
        return handleError(res, error);
    }
}
