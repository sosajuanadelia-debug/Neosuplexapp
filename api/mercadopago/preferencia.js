import { crearPedidoEnSupabase } from '../../lib/pedidos.js';
import { enviarCorreoPedido } from '../../lib/email.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

function getSiteOrigin(req) {
    if (process.env.SITE_URL) {
        return process.env.SITE_URL.replace(/\/$/, '');
    }
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
    return `${proto}://${host}`;
}

function hasValidAccessToken(token) {
    return Boolean(token && !token.includes('pega-aqui'));
}

function hasValidTestLink(link) {
    return Boolean(link && /^https?:\/\//i.test(link) && !link.includes('TU-PREF-ID'));
}

export default async function handler(req, res) {
    if (applyCors(req, res, 'POST,OPTIONS')) return;
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido.' });
    }

    try {
        const accessToken = (process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
        const fallbackTestLink = (process.env.MERCADOPAGO_TEST_LINK || '').trim();
        const forceSandbox = process.env.MERCADOPAGO_FORCE_SANDBOX === 'true';
        const currencyId = (process.env.MERCADOPAGO_CURRENCY || 'ARS').trim();

        const usaApiMp = hasValidAccessToken(accessToken);
        const usaLinkFijo = hasValidTestLink(fallbackTestLink);

        if (!usaApiMp && !usaLinkFijo) {
            return res.status(503).json({
                error: 'Falta configurar Mercado Pago en las variables de entorno (MERCADOPAGO_ACCESS_TOKEN de prueba o MERCADOPAGO_TEST_LINK).'
            });
        }

        const body = await readJsonBody(req);
        const pedido = await crearPedidoEnSupabase(body, 'pendiente');

        // Opción A: Crear preferencia real con Mercado Pago Checkout Pro (cuenta de prueba)
        if (usaApiMp) {
            const origin = getSiteOrigin(req);
            const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(origin);

            const preferencePayload = {
                items: pedido.items.map(item => ({
                    id: String(item.producto_id),
                    title: item.nombre_producto,
                    quantity: item.cantidad,
                    currency_id: currencyId,
                    unit_price: Number(item.precio_unitario)
                })),
                payer: {
                    name: pedido.cliente.nombre,
                    surname: pedido.cliente.apellido,
                    email: pedido.cliente.email
                },
                external_reference: String(pedido.pedidoId),
                back_urls: {
                    success: `${origin}/carrito.html?pago=aprobado&pedido=${pedido.pedidoId}`,
                    pending: `${origin}/carrito.html?pago=pendiente&pedido=${pedido.pedidoId}`,
                    failure: `${origin}/carrito.html?pago=fallido&pedido=${pedido.pedidoId}`
                },
                statement_descriptor: 'NEOSUPLEX'
            };

            if (!isLocalhost) {
                preferencePayload.auto_return = 'approved';
                preferencePayload.notification_url = `${origin}/api/mercadopago/webhook`;
            }

            const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(preferencePayload)
            });

            const mpData = await mpRes.json().catch(() => ({}));
            if (!mpRes.ok) {
                console.error('[Mercado Pago Preference Error]', mpData);
                throw Object.assign(
                    new Error(mpData.message || 'Mercado Pago rechazó la creación del link de pago.'),
                    { statusCode: 502 }
                );
            }

            const isTestToken = accessToken.startsWith('TEST-');
            const checkoutUrl = (isTestToken || forceSandbox)
                ? (mpData.sandbox_init_point || mpData.init_point)
                : (mpData.init_point || mpData.sandbox_init_point);

            const correo = await enviarCorreoPedido({
                ...pedido,
                tipoCorreo: 'pedido_registrado'
            });

            return res.status(201).json({
                ok: true,
                mode: isTestToken ? 'checkout_pro_sandbox' : 'checkout_pro',
                pedidoId: pedido.pedidoId,
                total: pedido.total,
                puntosOtorgados: pedido.puntosOtorgados,
                preferenceId: mpData.id,
                checkoutUrl,
                correoEnviado: correo.sent
            });
        }

        // Opción B: Link directo de cuenta de prueba configurado en MERCADOPAGO_TEST_LINK
        const correo = await enviarCorreoPedido({
            ...pedido,
            tipoCorreo: 'pedido_registrado'
        });

        return res.status(201).json({
            ok: true,
            mode: 'test_link',
            pedidoId: pedido.pedidoId,
            total: pedido.total,
            puntosOtorgados: pedido.puntosOtorgados,
            checkoutUrl: fallbackTestLink,
            correoEnviado: correo.sent
        });
    } catch (error) {
        return handleError(res, error);
    }
}
