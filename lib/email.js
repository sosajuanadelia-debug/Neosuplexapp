import nodemailer from 'nodemailer';

let cachedTransporter = null;

function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString('es-AR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function isEmailConfigured() {
    const user = (process.env.GMAIL_USER || '').trim();
    const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    return Boolean(
        user &&
        pass &&
        !user.includes('tu-correo') &&
        !pass.includes('tu-app-password')
    );
}

function getTransporter() {
    if (cachedTransporter) return cachedTransporter;

    const user = (process.env.GMAIL_USER || '').trim();
    const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();

    cachedTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }
    });

    return cachedTransporter;
}

export async function enviarCorreoPedido({
    pedidoId,
    total,
    puntosOtorgados = 0,
    estado = 'pendiente',
    cliente,
    direccion = '',
    codigoPostal = '',
    items = [],
    tipoCorreo = 'pedido_registrado'
}) {
    if (!isEmailConfigured()) {
        return { sent: false, reason: 'not_configured' };
    }

    const toEmail = String(cliente?.email || cliente?.cliente_email || '').trim();
    if (!toEmail) {
        return { sent: false, reason: 'missing_recipient' };
    }

    const nombreCompleto = `${cliente?.nombre || cliente?.cliente_nombre || ''} ${cliente?.apellido || cliente?.cliente_apellido || ''}`.trim() || 'Cliente';
    const esAprobado = tipoCorreo === 'pago_aprobado' || estado === 'confirmado';

    const subject = esAprobado
        ? `NeoSuplex - ¡Pago confirmado! Pedido #${pedidoId}`
        : `NeoSuplex - Resumen de tu Pedido #${pedidoId}`;

    const intro = esAprobado
        ? 'Tu pago con Mercado Pago fue <strong>aprobado</strong> y tu pedido ya está confirmado.'
        : 'Registramos tu pedido correctamente. Una vez que completes el pago en Mercado Pago, quedará confirmado.';

    const filasHtml = items.map(item => {
        const nombreProd = item.nombre_producto || item.nombre || 'Producto';
        const cantidad = Number(item.cantidad || 1);
        const precioUnit = Number(item.precio_unitario ?? item.precio ?? 0);
        const subtotal = precioUnit * cantidad;
        return `
            <tr>
                <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(nombreProd)}</td>
                <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:center;">${cantidad}</td>
                <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;">$${formatMoney(precioUnit)}</td>
                <td style="padding:10px 8px;border-bottom:1px solid #e5e7eb;text-align:right;"><strong>$${formatMoney(subtotal)}</strong></td>
            </tr>
        `;
    }).join('');

    const html = `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:620px;margin:0 auto;color:#111827;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">
            <div style="background:#000000;color:#10b981;padding:22px 24px;">
                <h2 style="margin:0;font-size:22px;">NeoSuplex · Pedido #${escapeHtml(pedidoId)}</h2>
                <p style="margin:6px 0 0;color:#d1d5db;font-size:13px;">Estado: <strong style="color:#10b981;text-transform:uppercase;">${escapeHtml(estado)}</strong></p>
            </div>
            <div style="padding:24px;">
                <p style="margin-top:0;">Hola <strong>${escapeHtml(nombreCompleto)}</strong>,</p>
                <p>${intro}</p>

                <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:14px;">
                    <thead>
                        <tr style="background:#f3f4f6;">
                            <th style="padding:10px 8px;text-align:left;">Producto</th>
                            <th style="padding:10px 8px;text-align:center;">Cant.</th>
                            <th style="padding:10px 8px;text-align:right;">Unitario</th>
                            <th style="padding:10px 8px;text-align:right;">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>${filasHtml}</tbody>
                </table>

                <p style="font-size:18px;text-align:right;margin:16px 0;">
                    Total: <strong style="color:#059669;">$${formatMoney(total)}</strong>
                </p>

                ${Number(puntosOtorgados) > 0 ? `<p style="background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;padding:10px 14px;border-radius:6px;font-size:14px;">Sumaste <strong>${Number(puntosOtorgados)} puntos NeoSuplex</strong> con esta compra.</p>` : ''}

                <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;">
                <p style="font-size:13px;color:#4b5563;margin:0;">
                    <strong>Datos de envío:</strong><br>
                    ${escapeHtml(direccion)}${codigoPostal ? ` (CP ${escapeHtml(codigoPostal)})` : ''}<br>
                    Correo: ${escapeHtml(toEmail)}
                </p>
            </div>
        </div>
    `;

    try {
        const transporter = getTransporter();
        const fromUser = (process.env.GMAIL_USER || '').trim();
        const bccVentas = (process.env.VENTAS_EMAIL || '').trim();

        const mailOptions = {
            from: `NeoSuplex <${fromUser}>`,
            to: toEmail,
            subject,
            html
        };

        if (bccVentas && bccVentas.toLowerCase() !== toEmail.toLowerCase()) {
            mailOptions.bcc = bccVentas;
        }

        const info = await transporter.sendMail(mailOptions);
        return { sent: true, messageId: info.messageId };
    } catch (error) {
        console.error('[Email Error]', error);
        return { sent: false, reason: error.message };
    }
}
