import crypto from 'node:crypto';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 horas

function getJwtSecret() {
    const secret = process.env.ADMIN_JWT_SECRET;
    if (!secret || secret.length < 16) {
        const error = new Error('ADMIN_JWT_SECRET no está configurado correctamente (mínimo 16 caracteres).');
        error.statusCode = 500;
        throw error;
    }
    return secret;
}

function base64UrlEncode(input) {
    return Buffer.from(input)
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

function base64UrlDecode(input) {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (padded.length % 4)) % 4;
    return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

function sign(data, secret) {
    return crypto
        .createHmac('sha256', secret)
        .update(data)
        .digest('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
}

export function createSessionToken(payload) {
    const secret = getJwtSecret();
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(
        JSON.stringify({
            ...payload,
            iat: Date.now(),
            exp: Date.now() + TOKEN_TTL_MS
        })
    );
    const signature = sign(`${header}.${body}`, secret);
    return `${header}.${body}.${signature}`;
}

export function verifySessionToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, body, providedSig] = parts;
    const secret = getJwtSecret();
    const expectedSig = sign(`${header}.${body}`, secret);

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null;
    }

    try {
        const payload = JSON.parse(base64UrlDecode(body));
        if (!payload.exp || Date.now() > payload.exp) return null;
        return payload;
    } catch {
        return null;
    }
}

export function getBearerToken(req) {
    const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
    if (typeof authHeader !== 'string') return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
}

export function requireAdmin(req, res) {
    try {
        const token = getBearerToken(req);
        const session = verifySessionToken(token);
        if (!session || session.role !== 'proveedor') {
            res.status(401).json({ error: 'Acceso no autorizado. Inicia sesión como proveedor.' });
            return null;
        }
        return session;
    } catch (err) {
        res.status(err.statusCode || 500).json({ error: err.message });
        return null;
    }
}

export function validateAdminCredentials(email, password) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'proveedor@neosuplex.com').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword) {
        const error = new Error('ADMIN_PASSWORD no está configurado en las variables de entorno.');
        error.statusCode = 500;
        throw error;
    }

    const inputEmail = String(email || '').trim().toLowerCase();
    const inputPass = String(password || '');

    const emailMatch = inputEmail === adminEmail;
    const passBufA = Buffer.from(inputPass);
    const passBufB = Buffer.from(adminPassword);
    const passMatch = passBufA.length === passBufB.length && crypto.timingSafeEqual(passBufA, passBufB);

    return emailMatch && passMatch;
}
