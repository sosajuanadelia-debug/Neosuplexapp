import { createClient } from '@supabase/supabase-js';

let cachedClient = null;

export function getSupabaseClient() {
    if (cachedClient) return cachedClient;

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

    if (!url || !key || url.includes('TU-PROYECTO') || key.includes('pega-aqui')) {
        const error = new Error(
            'Faltan configurar SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.'
        );
        error.statusCode = 503;
        throw error;
    }

    cachedClient = createClient(url, key, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    return cachedClient;
}

export function mapProductoFromDb(row) {
    if (!row) return null;
    return {
        id: Number(row.id),
        nombre: row.nombre,
        descripcion: row.descripcion ?? '',
        precio: Number(row.precio),
        categoria: row.categoria,
        imagenUrl: row.imagen_url,
        stock: Number(row.stock ?? 0),
        destacado: Boolean(row.destacado),
        createdAt: row.created_at ?? null,
        updatedAt: row.updated_at ?? null
    };
}

export function mapProductoToDb(body) {
    const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
    const categoria = typeof body.categoria === 'string' ? body.categoria.trim() : '';
    const imagenUrl = typeof body.imagenUrl === 'string'
        ? body.imagenUrl.trim()
        : (typeof body.imagen_url === 'string' ? body.imagen_url.trim() : '');
    const descripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
    const precio = Number(body.precio);
    const stock = Number.parseInt(body.stock, 10);
    const destacado = Boolean(body.destacado);

    if (!nombre) return { error: 'El nombre del producto es obligatorio.' };
    if (!categoria) return { error: 'La categoría es obligatoria.' };
    if (!imagenUrl) return { error: 'La URL o ruta de la imagen es obligatoria.' };
    if (!Number.isFinite(precio) || precio < 0) return { error: 'El precio debe ser un número válido mayor o igual a 0.' };
    if (!Number.isInteger(stock) || stock < 0) return { error: 'El stock debe ser un entero mayor o igual a 0.' };

    return {
        data: {
            nombre,
            descripcion,
            precio,
            categoria,
            imagen_url: imagenUrl,
            stock,
            destacado
        }
    };
}
