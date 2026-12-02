import { getSupabaseClient } from '../../lib/supabase.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

function mapearEstadoMp(mpStatus) {
    if (mpStatus === 'approved') return 'confirmado';
    if (mpStatus === 'rejected' || mpStatus === 'cancelled' || mpStatus === 'refunded') return 'cancelado';
    return 'pendiente';
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'POST,GET,OPTIONS')) return;

    if (req.method === 'GET') {
        return res.status(200).json({ ok: true, webhook: 'mercadopago' });
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const accessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
        if (!accessToken || accessToken.includes('pega-aqui')) {
            return res.status(200).json({ ok: true, ignored: 'MERCADOPAGO_ACCESS_TOKEN no configurado.' });
        }

        const body = await readJsonBody(req).catch(() => ({}));
        const type = req.query?.type || req.query?.topic || body.type || body.topic;
        const paymentId = req.query?.['data.id'] || req.query?.id || body?.data?.id;

        if (type !== 'payment' || !paymentId) {
            return res.status(200).json({ ok: true, ignored: true });
        }

        const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        if (!mpRes.ok) {
            console.error('[MP Webhook] No se pudo consultar el pago:', paymentId, mpRes.status);
            return res.status(200).json({ ok: false });
        }

        const payment = await mpRes.json();
        const pedidoId = Number.parseInt(payment.external_reference, 10);
        if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
            return res.status(200).json({ ok: true, ignored: 'sin external_reference válido' });
        }

        const nuevoEstado = mapearEstadoMp(payment.status);
        const supabase = getSupabaseClient();
        const { error } = await supabase
            .from('pedidos')
            .update({ estado: nuevoEstado })
            .eq('id', pedidoId);

        if (error) {
            console.error('[MP Webhook] Error actualizando pedido:', error);
            return res.status(500).json({ error: error.message });
        }

        return res.status(200).json({ ok: true, pedidoId, estado: nuevoEstado });
    } catch (error) {
        return handleError(res, error);
    }
}
