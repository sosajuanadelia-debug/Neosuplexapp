import { getSupabaseClient } from './supabase.js';

export async function crearPedidoEnSupabase(body, estadoInicial = 'pendiente') {
    const nombre = String(body.nombre || '').trim();
    const apellido = String(body.apellido || '').trim();
    const email = String(body.email || '').trim();
    const direccion = String(body.direccion || '').trim();
    const codigoPostal = String(body.codigoPostal || '').trim();
    const tipoCliente = body.tipoCliente === 'cliente' ? 'cliente' : 'invitado';
    const items = Array.isArray(body.items) ? body.items : [];

    if (!nombre || !apellido || !email || !direccion || !codigoPostal) {
        throw Object.assign(new Error('Completa todos los datos de envío obligatorios.'), { statusCode: 400 });
    }
    if (items.length === 0) {
        throw Object.assign(new Error('El carrito está vacío.'), { statusCode: 400 });
    }

    const requestedIds = [...new Set(items.map(i => Number(i.id)).filter(n => Number.isInteger(n) && n > 0))];
    if (requestedIds.length === 0) {
        throw Object.assign(new Error('Los productos del carrito no tienen ID válido.'), { statusCode: 400 });
    }

    const supabase = getSupabaseClient();
    const { data: productosDb, error: prodError } = await supabase
        .from('productos')
        .select('id, nombre, precio, stock, imagen_url, categoria')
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
            throw Object.assign(new Error(`El producto #${prodId} ya no existe en el catálogo.`), { statusCode: 400 });
        }
        if (Number(prod.stock) < cantidad) {
            throw Object.assign(
                new Error(`Stock insuficiente para "${prod.nombre}". Disponible: ${prod.stock}.`),
                { statusCode: 409 }
            );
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
            estado: estadoInicial,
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

    for (const upd of stockUpdates) {
        const { error: stockErr } = await supabase
            .from('productos')
            .update({ stock: upd.nuevoStock })
            .eq('id', upd.id);
        if (stockErr) {
            console.error(`No se pudo actualizar stock del producto ${upd.id}:`, stockErr);
        }
    }

    return {
        pedidoId: Number(pedido.id),
        total: Number(pedido.total),
        estado: pedido.estado || estadoInicial,
        puntosOtorgados,
        direccion,
        codigoPostal,
        cliente: { nombre, apellido, email },
        items: orderItemsPayload
    };
}
