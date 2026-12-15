import {
    createSessionToken,
    getBearerToken,
    validateAdminCredentials,
    verifySessionToken
} from '../../lib/auth.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { applyCors, readJsonBody, handleError } from '../../lib/http.js';

export default async function handler(req, res) {
    if (applyCors(req, res, 'GET,POST,PUT,OPTIONS')) return;

    const action = String(req.query?.action || '').trim().toLowerCase();

    try {
        // GET /api/auth/config
        if (action === 'config') {
            if (req.method !== 'GET') {
                return res.status(405).json({ error: 'Método no permitido.' });
            }

            const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
            const supabasePublishableKey = (
                process.env.SUPABASE_PUBLISHABLE_KEY ||
                process.env.SUPABASE_ANON_KEY ||
                ''
            ).trim();

            if (!supabaseUrl || !supabasePublishableKey || supabaseUrl.includes('TU-PROYECTO')) {
                return res.status(503).json({
                    configured: false,
                    error: 'Falta configurar SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en las variables de entorno.'
                });
            }

            return res.status(200).json({
                configured: true,
                supabaseUrl,
                supabasePublishableKey
            });
        }

        // POST /api/auth/login
        if (action === 'login') {
            if (req.method !== 'POST') {
                return res.status(405).json({ error: 'Método no permitido.' });
            }

            const body = await readJsonBody(req);
            const email = String(body.email || '').trim().toLowerCase();
            const password = String(body.password || '');

            if (!email || !password) {
                return res.status(400).json({ error: 'Ingresa correo electrónico y contraseña.' });
            }

            const adminEmail = (process.env.ADMIN_EMAIL || 'proveedor@neosuplex.com').trim().toLowerCase();

            if (email === adminEmail) {
                if (!validateAdminCredentials(email, password)) {
                    return res.status(401).json({ error: 'Credenciales de proveedor incorrectas.' });
                }

                const token = createSessionToken({ email, role: 'proveedor' });
                return res.status(200).json({
                    ok: true,
                    role: 'proveedor',
                    email,
                    token
                });
            }

            return res.status(401).json({
                ok: false,
                useSupabaseAuth: true,
                error: 'Credenciales inválidas.'
            });
        }

        // GET /api/auth/verify
        if (action === 'verify') {
            if (req.method !== 'GET') {
                return res.status(405).json({ error: 'Método no permitido.' });
            }

            const token = getBearerToken(req);
            if (!token) {
                return res.status(401).json({ authenticated: false });
            }

            const adminSession = verifySessionToken(token);
            if (adminSession) {
                return res.status(200).json({
                    authenticated: true,
                    email: adminSession.email,
                    role: adminSession.role
                });
            }

            const supabase = getSupabaseClient();
            const { data, error } = await supabase.auth.getUser(token);
            if (error || !data?.user) {
                return res.status(401).json({ authenticated: false });
            }

            const user = data.user;
            const meta = user.user_metadata || {};
            const fullName = meta.full_name || meta.name || '';
            const nombre = meta.nombre || meta.given_name || fullName.split(' ')[0] || '';
            const apellido = meta.apellido || meta.family_name || fullName.split(' ').slice(1).join(' ') || '';

            return res.status(200).json({
                authenticated: true,
                userId: user.id,
                email: user.email,
                role: 'cliente',
                nombre,
                apellido,
                avatarUrl: meta.avatar_url || meta.picture || ''
            });
        }

        // GET & PUT /api/auth/perfil (guardar y autocompletar datos de envío del usuario autenticado)
        if (action === 'perfil') {
            const token = getBearerToken(req);
            if (!token) {
                return res.status(401).json({ error: 'Debes iniciar sesión.' });
            }

            const supabase = getSupabaseClient();
            const { data: userData, error: userErr } = await supabase.auth.getUser(token);
            if (userErr || !userData?.user) {
                return res.status(401).json({ error: 'Sesión inválida o expirada.' });
            }

            const user = userData.user;
            const meta = user.user_metadata || {};
            const fullName = meta.full_name || meta.name || '';
            const defaultNombre = meta.nombre || meta.given_name || fullName.split(' ')[0] || '';
            const defaultApellido = meta.apellido || meta.family_name || fullName.split(' ').slice(1).join(' ') || '';

            if (req.method === 'GET') {
                let perfil = null;
                try {
                    const { data } = await supabase
                        .from('perfiles')
                        .select('nombre, apellido, email, direccion, codigo_postal, puntos')
                        .eq('id', user.id)
                        .maybeSingle();
                    perfil = data;
                } catch {}

                let direccion = perfil?.direccion || '';
                let codigoPostal = perfil?.codigo_postal || '';
                let nombre = perfil?.nombre || defaultNombre;
                let apellido = perfil?.apellido || defaultApellido;

                // Respaldo: si aún no hay dirección en perfiles, buscar el último pedido de este mismo email autenticado
                if ((!direccion || !codigoPostal) && user.email) {
                    const { data: ultimoPedido } = await supabase
                        .from('pedidos')
                        .select('cliente_nombre, cliente_apellido, direccion, codigo_postal')
                        .eq('cliente_email', user.email)
                        .order('created_at', { ascending: false })
                        .limit(1)
                        .maybeSingle();

                    if (ultimoPedido) {
                        if (!nombre) nombre = ultimoPedido.cliente_nombre || '';
                        if (!apellido) apellido = ultimoPedido.cliente_apellido || '';
                        if (!direccion) direccion = ultimoPedido.direccion || '';
                        if (!codigoPostal) codigoPostal = ultimoPedido.codigo_postal || '';
                    }
                }

                return res.status(200).json({
                    ok: true,
                    nombre,
                    apellido,
                    email: user.email || '',
                    direccion,
                    codigoPostal,
                    puntos: Number(perfil?.puntos || 0)
                });
            }

            if (req.method === 'PUT') {
                const body = await readJsonBody(req);
                const nombre = String(body.nombre || defaultNombre).trim();
                const apellido = String(body.apellido || defaultApellido).trim();
                const direccion = String(body.direccion || '').trim();
                const codigoPostal = String(body.codigoPostal || '').trim();

                try {
                    await supabase
                        .from('perfiles')
                        .upsert(
                            {
                                id: user.id,
                                email: user.email || '',
                                nombre,
                                apellido,
                                direccion,
                                codigo_postal: codigoPostal
                            },
                            { onConflict: 'id' }
                        );
                } catch (err) {
                    console.warn('[Perfil] No se pudo guardar en tabla perfiles:', err.message);
                }

                return res.status(200).json({
                    ok: true,
                    nombre,
                    apellido,
                    email: user.email || '',
                    direccion,
                    codigoPostal
                });
            }

            return res.status(405).json({ error: 'Método no permitido.' });
        }

        return res.status(404).json({ error: 'Ruta de autenticación no encontrada.' });
    } catch (error) {
        return handleError(res, error);
    }
}
