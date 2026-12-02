import { getSupabaseClient } from '../../lib/supabase.js';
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

        // Crear pedido desde el checkout público
        if (req.method === 'POST') {
            const body = await readJsonBody(req);
            const nombre = String(body.nombre || '').trim();
            const apellido = String(body.apellido || '').trim();
            const email = String(body.email || '').trim();
            const direccion = String(body.direccion || '').trim();
            const codigoPostal = String(body.codigoPostal || '').trim();
            const tipoCliente = body.tipoCliente === 'cliente' ? 'cliente' : 'invitado';
            const items = Array.isArray(body.items) ? body.items : [];

            if (!nombre || !apellido || !email || !direccion || !codigoPostal) {
                return res.status(400).json({ error: 'Completa todos los datos de envío obligatorios.' });
            }
            if (items.length === 0) {
                return res.status(400).json({ error: 'El carrito está vacío.' });
            }

            // Agrupar cantidades por productoId (si viene ID)
            const requestedIds = [...new Set(items.map(i => Number(i.id)).filter(n => Number.isInteger(n) && n > 0))];
            if (requestedIds.length === 0) {
                return res.status(400).json({ error: 'Los productos del carrito no tienen ID válido.' });
            }

            const supabase = getSupabaseClient();

            const { data: productosDb, error: prodError } = await supabase
                .from('productos')
                .select('id, nombre, precio, stock')
                .in('id', requestedIds);

            if (prodError) throw Object.assign(new Error(prodError.message), { statusCode: 500 });

            const productosMap = new Map((productosDb || []).map(p => [Number(p.id), p]));
            const cantidadPorProducto = new Map();

            for (const item of items) {
                const prodId = Number(item.id);
                const cantidad = Math.max(1, Number.parseInt(item.cantidad ?? 1, 10) || 1);
                cantidadPorProducto.set(prodId, (cantidadPorProducto.get(prodId) || 0) + cantidad);
            }

            let total = 0;
            const orderItemsPayload = [];
            const stockUpdates = [];

            for (const [prodId, cantidad] of cantidadPorProducto.entries()) {
                const prod = productosMap.get(prodId);
                if (!prod) {
                    return res.status(400).json({ error: `El producto #${prodId} ya no existe en el catálogo.` });
                }
                if (Number(prod.stock) < cantidad) {
                    return res.status(409).json({
                        error: `Stock insuficiente para "${prod.nombre}". Disponible: ${prod.stock}.`
                    });
                }

                const precioUnitario = Number(prod.precio);
                total += precioUnitario * cantidad;

                orderItemsPayload.push({
                    producto_id: prodId,
                    nombre_producto: prod.nombre,
                    precio_unitario: precioUnitario,
                    cantidad
                });

                stockUpdates.push({
                    id: prodId,
                    nuevoStock: Number(prod.stock) - cantidad
                });
            }

            const puntosOtorgados = tipoCliente === 'cliente' ? Math.max(500, Math.floor(total / 100)) : 0;

            const { data: pedido, error: pedidoError } = await supabase
                .from('pedidos')
                .insert({
                    cliente_nombre: nombre,
                    cliente_apellido: apellido,
                    cliente_email: email,
                    direccion,
                    codigo_postal: codigoPostal,
                    tipo_cliente: tipoCliente,
                    total,
                    estado: 'confirmado',
                    puntos_otorgados: puntosOtorgados
                })
                .select('*')
                .single();

            if (pedidoError) throw Object.assign(new Error(pedidoError.message), { statusCode: 500 });

            const itemsWithOrderId = orderItemsPayload.map(item => ({
                ...item,
                pedido_id: pedido.id
            }));

            const { error: itemsError } = await supabase
                .from('pedido_items')
                .insert(itemsWithOrderId);

            if (itemsError) throw Object.assign(new Error(itemsError.message), { statusCode: 500 });

            // Descontar stock en Supabase
            for (const upd of stockUpdates) {
                const { error: stockErr } = await supabase
                    .from('productos')
                    .update({ stock: upd.nuevoStock })
                    .eq('id', upd.id);
                if (stockErr) {
                    console.error(`No se pudo actualizar stock del producto ${upd.id}:`, stockErr);
                }
            }

            return res.status(201).json({
                ok: true,
                pedidoId: Number(pedido.id),
                total: Number(pedido.total),
                puntosOtorgados
            });
        }

        return res.status(405).json({ error: 'Método no permitido.' });
    } catch (error) {
        return handleError(res, error);
    }
}
