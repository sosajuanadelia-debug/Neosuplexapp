import { getSupabaseClient } from '../../lib/supabase.js';
import { applyCors, handleError } from '../../lib/http.js';

function mapearEstadoMp(mpStatus) {
    if (mpStatus === 'approved') return 'confirmado';
    if (mpStatus === 'rejected' || mpStatus === 'cancelled' || mpStatus === 'refunded') return 'cancelado';
    return 'pendiente';
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const pedidoId = Number.parseInt(req.query?.pedido, 10);
        const paymentId = String(req.query?.payment_id || '').trim();
        const accessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();

        if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
            return res.status(400).json({ error: 'Número de pedido inválido.' });
        }

        if (!paymentId || !accessToken || accessToken.includes('pega-aqui')) {
            return res.status(200).json({ ok: true, verified: false, pedidoId });
        }

        const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        if (!mpRes.ok) {
            return res.status(200).json({ ok: true, verified: false, pedidoId });
        }

        const payment = await mpRes.json();
        if (String(payment.external_reference) !== String(pedidoId)) {
            return res.status(400).json({ error: 'El pago no corresponde a este pedido.' });
        }

        const nuevoEstado = mapearEstadoMp(payment.status);
        const supabase = getSupabaseClient();
        await supabase
            .from('pedidos')
            .update({ estado: nuevoEstado })
            .eq('id', pedidoId);

        return res.status(200).json({
            ok: true,
            verified: true,
            pedidoId,
            mpStatus: payment.status,
            estado: nuevoEstado
        });
    } catch (error) {
        return handleError(res, error);
    }
}
