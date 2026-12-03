import { applyCors, readJsonBody, handleError } from '../lib/http.js';

function resolveN8nChatUrl() {
    const direct = (process.env.N8N_CHAT_WEBHOOK_URL || '').trim();
    if (direct && /^https?:\/\//i.test(direct) && !direct.includes('tu-instancia-n8n')) {
        return direct;
    }

    const base = (process.env.N8N_WEBHOOK_BASE_URL || '').trim().replace(/\/$/, '');
    if (base && /^https?:\/\//i.test(base) && !base.includes('tu-n8n')) {
        return `${base}/webhook/suplexfit-chat`;
    }

    return null;
}

function resolveSiteUrl(req) {
    if (process.env.SITE_URL) {
        return process.env.SITE_URL.trim().replace(/\/$/, '');
    }
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
    return `${proto}://${host}`.replace(/\/$/, '');
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'POST,OPTIONS')) return;
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const body = await readJsonBody(req);
        const message = String(body.message || body.chatInput || '').trim();
        const sessionId = String(body.sessionId || 'sesion-web-default').trim();
        const siteUrl = resolveSiteUrl(req);

        if (!message) {
            return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
        }

        const webhookUrl = resolveN8nChatUrl();
        if (!webhookUrl) {
            return res.status(503).json({
                ok: false,
                configured: false,
                error: 'N8N_CHAT_WEBHOOK_URL no está configurado.'
            });
        }

        const n8nRes = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true'
            },
            body: JSON.stringify({
                message,
                chatInput: message,
                sessionId,
                siteUrl
            }),
            signal: AbortSignal.timeout(25000)
        });

        const rawText = await n8nRes.text();
        let data = {};
        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch {
            data = { reply: rawText };
        }

        if (!n8nRes.ok) {
            console.error('[n8n Chat Error]', n8nRes.status, rawText.slice(0, 300));
            return res.status(502).json({
                ok: false,
                error: data.error || data.message || `n8n devolvió HTTP ${n8nRes.status}. Verifica que el flujo esté activo.`
            });
        }

        let reply = String(
            data.reply || data.output || data.text || data.response || data.message || ''
        ).trim();

        // Respaldo automático si en n8n quedó el System Message en modo Fixed con {{ $json.siteUrl }} literal
        reply = reply
            .replace(/\{\{\s*\$json\.siteUrl\s*\}\}/g, siteUrl)
            .replace(/https?:\/\/midominio\.com/gi, siteUrl);

        if (!reply) {
            return res.status(502).json({
                ok: false,
                error: 'n8n respondió sin contenido. Verifica el nodo "Responder al Chat Web".'
            });
        }

        return res.status(200).json({
            ok: true,
            source: 'n8n',
            sessionId: data.sessionId || sessionId,
            reply
        });
    } catch (error) {
        if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
            return res.status(504).json({ ok: false, error: 'El asistente tardó demasiado en responder.' });
        }
        return handleError(res, error);
    }
}
