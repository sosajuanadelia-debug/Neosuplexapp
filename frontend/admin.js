// admin.js - Panel de proveedor conectado a Vercel API + Supabase
const API_BASE = '/api';
const API_PRODUCTOS = `${API_BASE}/productos`;
const API_PEDIDOS = `${API_BASE}/pedidos`;
const FALLBACK_IMAGE = 'imagenes/Logo1.0.png';

let listaProductos = [];
let listaPedidos = [];

function getAuthHeaders(extra = {}) {
    const token = localStorage.getItem('neosuplex_token') || '';
    return {
        Authorization: `Bearer ${token}`,
        ...extra
    };
}

function escapeHtml(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function cerrarSesionProveedor() {
    localStorage.removeItem('neosuplex_token');
    localStorage.removeItem('neosuplex_role');
    localStorage.removeItem('neosuplex_email');
    localStorage.removeItem('esProveedor');
    window.location.href = 'login.html';
}

async function verificarAccesoProveedor() {
    const token = localStorage.getItem('neosuplex_token');
    if (!token) {
        window.location.href = 'login.html';
        return false;
    }

    try {
        const res = await fetch(`${API_BASE}/auth/verify`, {
            headers: getAuthHeaders()
        });
        if (!res.ok) {
            cerrarSesionProveedor();
            return false;
        }
        const data = await res.json();
        if (!data.authenticated || data.role !== 'proveedor') {
            cerrarSesionProveedor();
            return false;
        }
        const emailBadge = document.getElementById('admin-email-badge');
        if (emailBadge) emailBadge.innerText = data.email;
        return true;
    } catch (err) {
        console.error('Error al verificar sesión:', err);
        cerrarSesionProveedor();
        return false;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const autorizado = await verificarAccesoProveedor();
    if (!autorizado) return;

    document.getElementById('form-producto')?.addEventListener('submit', guardarProducto);
    document.getElementById('btn-cancelar')?.addEventListener('click', limpiarFormulario);
    document.getElementById('btn-logout')?.addEventListener('click', cerrarSesionProveedor);

    await Promise.all([cargarProductosEnTabla(), cargarPedidosEnTabla()]);
});

// ==========================================
// 1. PRODUCTOS (CRUD)
// ==========================================
async function cargarProductosEnTabla() {
    const tbody = document.getElementById('tabla-productos');
    if (!tbody) return;

    try {
        const respuesta = await fetch(API_PRODUCTOS);
        const productos = await respuesta.json();
        if (!respuesta.ok) throw new Error(productos.error || 'Error al obtener productos.');

        listaProductos = productos;
        tbody.innerHTML = '';

        if (productos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#888;">No hay productos cargados todavía.</td></tr>';
            return;
        }

        productos.forEach(p => {
            const stockActual = Number(p.stock || 0);
            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td>
                    <img src="${escapeHtml(p.imagenUrl)}" width="50" height="50"
                         style="object-fit:contain; border-radius:5px; border: 1px solid #444; background:#000;"
                         onerror="this.src='${FALLBACK_IMAGE}'">
                </td>
                <td style="font-weight: bold;">
                    ${escapeHtml(p.nombre)}
                    ${p.destacado ? '<span class="badge-destacado">Destacado</span>' : ''}
                    <br>
                    <span style="font-size:12px; color:#888; font-weight:normal;">${escapeHtml(p.categoria)}</span>
                </td>
                <td>$${Number(p.precio).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                <td style="color:${stockActual > 0 ? '#00d26a' : '#ff4444'};">${stockActual} uds.</td>
                <td>
                    <button type="button" class="btn-edit" onclick="prepararEdicion(${p.id})"><i class="fas fa-edit"></i> Editar</button>
                    <button type="button" class="btn-danger" onclick="eliminarProducto(${p.id})"><i class="fas fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(fila);
        });
    } catch (error) {
        console.error('Error al cargar la tabla:', error);
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#ff4444;">${escapeHtml(error.message)}</td></tr>`;
    }
}

async function guardarProducto(evento) {
    evento.preventDefault();

    const id = document.getElementById('prod-id').value;
    const productoData = {
        nombre: document.getElementById('prod-nombre').value.trim(),
        precio: parseFloat(document.getElementById('prod-precio').value),
        categoria: document.getElementById('prod-categoria').value,
        imagenUrl: document.getElementById('prod-imagen').value.trim(),
        stock: parseInt(document.getElementById('prod-stock').value, 10),
        descripcion: document.getElementById('prod-descripcion').value.trim(),
        destacado: Boolean(document.getElementById('prod-destacado')?.checked)
    };

    try {
        const url = id ? `${API_PRODUCTOS}/${id}` : API_PRODUCTOS;
        const metodoHTTP = id ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method: metodoHTTP,
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify(productoData)
        });

        if (res.status === 401) {
            alert('Tu sesión expiró. Inicia sesión nuevamente.');
            cerrarSesionProveedor();
            return;
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo guardar el producto.');

        limpiarFormulario();
        await cargarProductosEnTabla();
        alert(id ? '¡Producto modificado con éxito!' : '¡Nuevo producto agregado a la tienda!');
    } catch (error) {
        console.error('Error al guardar:', error);
        alert(error.message || 'Hubo un error de conexión con el servidor.');
    }
}

async function eliminarProducto(id) {
    if (!confirm('¿Estás 100% seguro de que quieres eliminar este suplemento para siempre?')) return;

    try {
        const res = await fetch(`${API_PRODUCTOS}/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (res.status === 401) {
            cerrarSesionProveedor();
            return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo eliminar el producto.');
        await cargarProductosEnTabla();
    } catch (error) {
        console.error('Error al eliminar:', error);
        alert(error.message || 'No se pudo eliminar el producto.');
    }
}

function prepararEdicion(idBuscado) {
    const producto = listaProductos.find(p => Number(p.id) === Number(idBuscado));
    if (!producto) return;

    document.getElementById('prod-id').value = producto.id;
    document.getElementById('prod-nombre').value = producto.nombre;
    document.getElementById('prod-precio').value = producto.precio;
    document.getElementById('prod-categoria').value = producto.categoria;
    document.getElementById('prod-imagen').value = producto.imagenUrl;
    document.getElementById('prod-stock').value = producto.stock ?? 0;
    document.getElementById('prod-descripcion').value = producto.descripcion || '';
    const checkDestacado = document.getElementById('prod-destacado');
    if (checkDestacado) checkDestacado.checked = Boolean(producto.destacado);

    const btnGuardar = document.getElementById('btn-guardar');
    btnGuardar.innerHTML = '<i class="fas fa-sync-alt"></i> Actualizar Producto';
    btnGuardar.style.background = '#ffb800';
    document.getElementById('btn-cancelar').style.display = 'inline-block';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function limpiarFormulario() {
    document.getElementById('form-producto').reset();
    document.getElementById('prod-id').value = '';

    const btnGuardar = document.getElementById('btn-guardar');
    btnGuardar.innerHTML = '<i class="fas fa-save"></i> Guardar Producto';
    btnGuardar.style.background = '#00d26a';
    document.getElementById('btn-cancelar').style.display = 'none';
}

// ==========================================
// 2. PEDIDOS RECIBIDOS (SUPABASE)
// ==========================================
async function cargarPedidosEnTabla() {
    const tbody = document.getElementById('tabla-pedidos');
    if (!tbody) return;

    try {
        const res = await fetch(API_PEDIDOS, {
            headers: getAuthHeaders()
        });
        if (res.status === 401) {
            cerrarSesionProveedor();
            return;
        }
        const pedidos = await res.json();
        if (!res.ok) throw new Error(pedidos.error || 'No se pudieron cargar los pedidos.');

        listaPedidos = pedidos;
        tbody.innerHTML = '';

        if (pedidos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#888;">Todavía no hay pedidos registrados.</td></tr>';
            return;
        }

        pedidos.forEach(pedido => {
            const fecha = new Date(pedido.created_at).toLocaleString('es-AR');
            const itemsTexto = (pedido.pedido_items || [])
                .map(i => `${escapeHtml(i.nombre_producto)} x${i.cantidad}`)
                .join('<br>');

            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td><strong>#${pedido.id}</strong><br><span style="font-size:11px; color:#888;">${escapeHtml(fecha)}</span></td>
                <td>
                    ${escapeHtml(pedido.cliente_nombre)} ${escapeHtml(pedido.cliente_apellido)}<br>
                    <span style="font-size:12px; color:#888;">${escapeHtml(pedido.cliente_email)}</span><br>
                    <span style="font-size:11px; color:#666;">${escapeHtml(pedido.direccion)} (CP ${escapeHtml(pedido.codigo_postal)})</span>
                </td>
                <td style="font-size:13px;">${itemsTexto || '-'}</td>
                <td style="color:#00d26a; font-weight:bold;">$${Number(pedido.total).toLocaleString('es-AR', { minimumFractionDigits: 2 })}</td>
                <td><span style="font-size:12px; text-transform:capitalize;">${escapeHtml(pedido.tipo_cliente)}</span></td>
                <td>
                    <select class="select-estado" onchange="cambiarEstadoPedido(${pedido.id}, this.value)">
                        <option value="pendiente" ${pedido.estado === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                        <option value="confirmado" ${pedido.estado === 'confirmado' ? 'selected' : ''}>Confirmado</option>
                        <option value="enviado" ${pedido.estado === 'enviado' ? 'selected' : ''}>Enviado</option>
                        <option value="cancelado" ${pedido.estado === 'cancelado' ? 'selected' : ''}>Cancelado</option>
                    </select>
                </td>
            `;
            tbody.appendChild(fila);
        });
    } catch (error) {
        console.error('Error al cargar pedidos:', error);
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#ff4444;">${escapeHtml(error.message)}</td></tr>`;
    }
}

async function cambiarEstadoPedido(pedidoId, nuevoEstado) {
    try {
        const res = await fetch(`${API_PEDIDOS}/${pedidoId}`, {
            method: 'PATCH',
            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ estado: nuevoEstado })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudo actualizar el estado.');
    } catch (error) {
        alert(error.message);
        await cargarPedidosEnTabla();
    }
}

function mostrarSeccionAdmin(seccion) {
    const secProductos = document.getElementById('seccion-productos');
    const secPedidos = document.getElementById('seccion-pedidos');
    const tabProductos = document.getElementById('tab-productos');
    const tabPedidos = document.getElementById('tab-pedidos');

    if (seccion === 'pedidos') {
        secProductos.style.display = 'none';
        secPedidos.style.display = 'block';
        tabProductos.classList.remove('active');
        tabPedidos.classList.add('active');
        cargarPedidosEnTabla();
    } else {
        secProductos.style.display = 'block';
        secPedidos.style.display = 'none';
        tabProductos.classList.add('active');
        tabPedidos.classList.remove('active');
    }
}
