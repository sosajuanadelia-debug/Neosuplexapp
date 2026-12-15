import { crearPedidoEnSupabase } from '../../lib/pedidos.js';
import { enviarCorreoPedido } from '../../lib/email.js';
import { getCryptoWallets, obtenerCotizacionesArs } from './cotizacion.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

const MONEDAS_VALIDAS = new Set(['USDT', 'BTC', 'ETH']);

function formatearMontoCripto(totalArs, rateArs, moneda) {
    const raw = Number(totalArs) / Number(rateArs);
    const decimales = moneda === 'USDT' ? 2 : 6;
    return Number(raw.toFixed(decimales));
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'POST,OPTIONS')) return;
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const body = await readJsonBody(req);
        const moneda = String(body.moneda || 'USDT').trim().toUpperCase();
        const txHash = String(body.txHash || '').trim().slice(0, 120);

        if (!MONEDAS_VALIDAS.has(moneda)) {
            return res.status(400).json({ error: 'Criptomoneda no soportada. Usa USDT, BTC o ETH.' });
        }

        const pedido = await crearPedidoEnSupabase(body, 'pendiente');
        const { rates } = await obtenerCotizacionesArs();
        const wallets = getCryptoWallets();
        const walletInfo = wallets[moneda];
        const montoCripto = formatearMontoCripto(pedido.total, rates[moneda], moneda);

        const correo = await enviarCorreoPedido({
            ...pedido,
            estado: `pendiente (Cripto ${moneda}: ${montoCripto} ${moneda}${txHash ? ` · Tx: ${txHash}` : ''})`,
            tipoCorreo: 'pedido_registrado'
        });

        return res.status(201).json({
            ok: true,
            metodo: 'cripto',
            pedidoId: pedido.pedidoId,
            total: pedido.total,
            puntosOtorgados: pedido.puntosOtorgados,
            moneda,
            red: walletInfo.red,
            wallet: walletInfo.address,
            montoCripto,
            txHash,
            correoEnviado: correo.sent
        });
    } catch (error) {
        return handleError(res, error);
    }
}
