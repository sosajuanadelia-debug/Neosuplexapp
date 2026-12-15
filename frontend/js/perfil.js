// ==========================================
// MI CUENTA / PERFIL DE USUARIO (perfil.html)
// ==========================================
function mostrarAlertaPerfil(idElemento, mensaje, tipo = 'success') {
    const box = document.getElementById(idElemento);
    if (!box) return;
    if (!mensaje) {
        box.style.display = 'none';
        return;
    }
    box.className = `profile-alert ${tipo}`;
    box.innerText = mensaje;
    box.style.display = 'block';
}

function renderizarPedidosPerfil(pedidos) {
    const tbody = document.getElementById('perfil-tabla-pedidos');
    if (!tbody) return;

    if (!Array.isArray(pedidos) || pedidos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--color-text-dull); padding:24px;">Todavía no realizaste compras con esta cuenta.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    pedidos.forEach(p => {
        const fecha = p.created_at ? new Date(p.created_at).toLocaleDateString('es-AR') : '';
        const itemsHtml = (p.pedido_items || [])
            .map(i => `${escapeHtml(i.nombre_producto)} × ${i.cantidad}`)
            .join('<br>');
        const estadoLimpio = String(p.estado || 'pendiente').toLowerCase();

        tbody.innerHTML += `
            <tr>
                <td><strong>#${p.id}</strong><br><span style="font-size:12px; color:var(--color-text-dull);">${escapeHtml(fecha)}</span></td>
                <td>${itemsHtml || '-'}</td>
                <td style="color:var(--color-primary); font-weight:700;">$${formatearPrecio(p.total)}</td>
                <td><span class="order-status ${escapeHtml(estadoLimpio)}">${escapeHtml(estadoLimpio)}</span></td>
            </tr>
        `;
    });
}

async function cargarDatosPerfil() {
    const token = localStorage.getItem('neosuplex_token');
    const role = localStorage.getItem('neosuplex_role');

    if (!token) {
        window.location.href = 'login.html';
        return;
    }
    if (role === 'proveedor') {
        window.location.href = 'proveedor.html';
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/auth/perfil`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (res.status === 401) {
            cerrarSesionUsuario();
            return;
        }

        const data = await res.json();
        if (!res.ok || !data.ok) {
            throw new Error(data.error || 'No se pudo cargar tu perfil.');
        }

        const nombreCompleto = `${data.nombre || ''} ${data.apellido || ''}`.trim() || 'Mi Cuenta';
        document.getElementById('perfil-titulo').innerText = nombreCompleto;
        document.getElementById('perfil-email-header').innerText = data.email || '';
        document.getElementById('perfil-puntos').innerHTML = `<i class="fas fa-star"></i> ${Number(data.puntos || 0)} puntos`;

        const providerEl = document.getElementById('perfil-provider');
        const isGoogle = data.provider === 'google';
        if (providerEl) {
            providerEl.innerHTML = isGoogle
                ? '<i class="fab fa-google"></i> Acceso con Google'
                : '<i class="fas fa-envelope"></i> Correo personal';
        }
        const googleNote = document.getElementById('google-pass-note');
        if (googleNote) googleNote.style.display = isGoogle ? 'block' : 'none';

        const avatarEl = document.getElementById('perfil-avatar');
        if (avatarEl && data.avatarUrl) {
            avatarEl.innerHTML = `<img src="${escapeHtml(data.avatarUrl)}" alt="Avatar">`;
        } else if (avatarEl && data.nombre) {
            avatarEl.innerText = data.nombre.charAt(0).toUpperCase();
        }

        document.getElementById('perfil-nombre').value = data.nombre || '';
        document.getElementById('perfil-apellido').value = data.apellido || '';
        document.getElementById('perfil-telefono').value = data.telefono || '';
        document.getElementById('perfil-direccion').value = data.direccion || '';
        document.getElementById('perfil-cp').value = data.codigoPostal || '';

        if (data.nombre) localStorage.setItem('neosuplex_nombre', data.nombre);
        if (data.apellido) localStorage.setItem('neosuplex_apellido', data.apellido);
        if (data.telefono) localStorage.setItem('neosuplex_telefono', data.telefono);
        if (data.direccion) localStorage.setItem('neosuplex_direccion', data.direccion);
        if (data.codigoPostal) localStorage.setItem('neosuplex_cp', data.codigoPostal);

        renderizarPedidosPerfil(data.pedidos || []);
    } catch (err) {
        mostrarAlertaPerfil('perfil-alert', err.message, 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('form-perfil')) return;

    cargarDatosPerfil();

    // 1. Guardar datos personales y de envío
    document.getElementById('form-perfil').addEventListener('submit', async (event) => {
        event.preventDefault();
        const btn = document.getElementById('btn-guardar-perfil');
        const token = localStorage.getItem('neosuplex_token');

        const payload = {
            nombre: document.getElementById('perfil-nombre').value.trim(),
            apellido: document.getElementById('perfil-apellido').value.trim(),
            telefono: document.getElementById('perfil-telefono').value.trim(),
            direccion: document.getElementById('perfil-direccion').value.trim(),
            codigoPostal: document.getElementById('perfil-cp').value.trim()
        };

        mostrarAlertaPerfil('perfil-alert', '');
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';

        try {
            const res = await fetch(`${API_BASE}/auth/perfil`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                throw new Error(data.error || 'No se pudieron guardar los cambios.');
            }

            localStorage.setItem('neosuplex_nombre', payload.nombre);
            localStorage.setItem('neosuplex_apellido', payload.apellido);
            localStorage.setItem('neosuplex_telefono', payload.telefono);
            localStorage.setItem('neosuplex_direccion', payload.direccion);
            localStorage.setItem('neosuplex_cp', payload.codigoPostal);

            document.getElementById('perfil-titulo').innerText = `${payload.nombre} ${payload.apellido}`.trim();
            actualizarHeaderSesion();
            mostrarAlertaPerfil('perfil-alert', '¡Tus datos personales y de envío se guardaron correctamente!', 'success');
        } catch (err) {
            mostrarAlertaPerfil('perfil-alert', err.message, 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-save"></i> Guardar Cambios';
        }
    });

    // 2. Cambiar contraseña en Supabase Auth
    document.getElementById('form-password').addEventListener('submit', async (event) => {
        event.preventDefault();
        const pass = document.getElementById('sec-pass-new').value;
        const confirm = document.getElementById('sec-pass-confirm').value;
        const btn = document.getElementById('btn-cambiar-pass');

        mostrarAlertaPerfil('seguridad-alert', '');
        if (pass !== confirm) {
            mostrarAlertaPerfil('seguridad-alert', 'Las contraseñas no coinciden.', 'error');
            return;
        }

        btn.disabled = true;
        btn.innerText = 'Actualizando...';

        try {
            const sb = await obtenerSupabaseClient();
            const { error } = await sb.auth.updateUser({ password: pass });
            if (error) throw error;
            event.target.reset();
            mostrarAlertaPerfil('seguridad-alert', '¡Contraseña actualizada correctamente!', 'success');
        } catch (err) {
            mostrarAlertaPerfil('seguridad-alert', traducirErrorAuth(err.message), 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-key"></i> Actualizar Contraseña';
        }
    });

    // 3. Cambiar correo electrónico en Supabase Auth
    document.getElementById('form-email').addEventListener('submit', async (event) => {
        event.preventDefault();
        const newEmail = document.getElementById('sec-email-new').value.trim();
        const btn = document.getElementById('btn-cambiar-email');

        mostrarAlertaPerfil('seguridad-alert', '');
        btn.disabled = true;
        btn.innerText = 'Enviando confirmación...';

        try {
            const sb = await obtenerSupabaseClient();
            const { error } = await sb.auth.updateUser({ email: newEmail });
            if (error) throw error;
            event.target.reset();
            mostrarAlertaPerfil(
                'seguridad-alert',
                `Enviamos un enlace de confirmación a ${newEmail} para completar el cambio de correo.`,
                'success'
            );
        } catch (err) {
            mostrarAlertaPerfil('seguridad-alert', traducirErrorAuth(err.message), 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-envelope"></i> Cambiar Correo';
        }
    });
});
