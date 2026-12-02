export function applyCors(req, res, methods = 'GET,POST,PUT,PATCH,DELETE,OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.status(204).end();
        return true;
    }
    return false;
}

export async function readJsonBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body;
    }
    if (typeof req.body === 'string' && req.body.trim()) {
        return JSON.parse(req.body);
    }

    return new Promise((resolve, reject) => {
        let raw = '';
        req.on('data', chunk => {
            raw += chunk;
            if (raw.length > 1_000_000) {
                reject(Object.assign(new Error('Payload demasiado grande.'), { statusCode: 413 }));
            }
        });
        req.on('end', () => {
            if (!raw.trim()) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch {
                reject(Object.assign(new Error('JSON inválido en el cuerpo de la solicitud.'), { statusCode: 400 }));
            }
        });
        req.on('error', reject);
    });
}

export function handleError(res, error) {
    console.error('[API Error]', error);
    const status = error?.statusCode || 500;
    const message = error?.message || 'Error interno del servidor.';
    return res.status(status).json({ error: message });
}
