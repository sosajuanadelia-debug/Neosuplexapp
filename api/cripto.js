import { crearPedidoEnSupabase } from '../lib/pedidos.js';
import { enviarCorreoPedido } from '../lib/email.js';
import { applyCors, readJsonBody, handleError } from '../lib/http.js';

const FALLBACK_RATES_ARS = {
    USDT: 1200,
    BTC: 115000000,
    ETH: 3800000
};

const MONEDAS_VALIDAS = new Set(['USDT', 'BTC', 'ETH']);

function getCryptoWallets() {
    return {
        USDT: {
            nombre: 'Tether (USDT)',
            red: (process.env.CRYPTO_NETWORK_USDT || 'TRC-20 (Tron)').trim(),
            address: (process.env.CRYPTO_WALLET_USDT || 'TNeoSuplexDemoWalletUSDTTRC20Prueba01').trim(),
            demo: !process.env.CRYPTO_WALLET_USDT
        },
        BTC: {
            nombre: 'Bitcoin (BTC)',
            red: (process.env.CRYPTO_NETWORK_BTC || 'Red Bitcoin (BTC)').trim(),
            address: (process.env.CRYPTO_WALLET_BTC || 'bc1qneosuplexdemowalletbtcprueba000001').trim(),
            demo: !process.env.CRYPTO_WALLET_BTC
        },
        ETH: {
            nombre: 'Ethereum (ETH)',
            red: (process.env.CRYPTO_NETWORK_ETH || 'ERC-20 (Ethereum)').trim(),
            address: (process.env.CRYPTO_WALLET_ETH || '0xNeoSuplexDemoWalletETHPrueba0000000001').trim(),
            demo: !process.env.CRYPTO_WALLET_ETH
        }
    };
}

async function obtenerCotizacionesArs() {
    try {
        const res = await fetch(
            'https://api.coingecko.com/api/v3/simple/price?ids=tether,bitcoin,ethereum&vs_currencies=ars',
            { signal: AbortSignal.timeout(4000) }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        return {
            source: 'live',
            rates: {
                USDT: Number(data?.tether?.ars) || FALLBACK_RATES_ARS.USDT,
                BTC: Number(data?.bitcoin?.ars) || FALLBACK_RATES_ARS.BTC,
                ETH: Number(data?.ethereum?.ars) || FALLBACK_RATES_ARS.ETH
            }
        };
    } catch {
        return {
            source: 'referencial',
            rates: { ...FALLBACK_RATES_ARS }
        };
    }
}

function formatearMontoCripto(totalArs, rateArs, moneda) {
    const raw = Number(totalArs) / Number(rateArs);
    const decimales = moneda === 'USDT' ? 2 : 6;
    return Number(raw.toFixed(decimales));
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

    try {
        if (req.method === 'GET') {
            const { source, rates } = await obtenerCotizacionesArs();
            const wallets = getCryptoWallets();
            return res.status(200).json({
                ok: true,
                source,
                rates,
                wallets,
                updatedAt: new Date().toISOString()
            });
        }

        if (req.method === 'POST') {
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
        }

        return res.status(405).json({ error: 'Método no permitido.' });
    } catch (error) {
        return handleError(res, error);
    }
}
