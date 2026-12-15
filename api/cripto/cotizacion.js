import { applyCors } from '../../lib/http.js';

const FALLBACK_RATES_ARS = {
    USDT: 1200,
    BTC: 115000000,
    ETH: 3800000
};

export function getCryptoWallets() {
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

export async function obtenerCotizacionesArs() {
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

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,OPTIONS')) return;
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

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
