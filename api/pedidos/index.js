import { getSupabaseClient } from '../../lib/supabase.js';
import { crearPedidoEnSupabase } from '../../lib/pedidos.js';
import { enviarCorreoPedido } from '../../lib/email.js';
import { requireAdmin } from '../../lib/auth.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,POST,OPTIONS')) return;

    try {
        // Listar pedidos (solo proveedor)
        if (req.method === 'GET') {
            if (!requireAdmin(req, res)) return;

            const supabase = getSupabaseClient();
            const { data, error } = await supabase
                .from('pedidos')
                .select('*, pedido_items(*)')
                .order('created_at', { ascending: false });

            if (error) throw Object.assign(new Error(error.message), { statusCode: 500 });

            return res.status(200).json(data || []);
        }

        // Crear pedido directo
        if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const resultado = await crearPedidoEnSupabase(body, 'confirmado');
            const correo = await enviarCorreoPedido({
                ...resultado,
                tipoCorreo: 'pago_aprobado'
            });

            return res.status(201).json({
                ok: true,
                pedidoId: resultado.pedidoId,
                total: resultado.total,
                puntosOtorgados: resultado.puntosOtorgados,
                correoEnviado: correo.sent
            });
        }

        return res.status(405).json({ error: 'Método no permitido.' });
    } catch (error) {
        return handleError(res, error);
    }
}
