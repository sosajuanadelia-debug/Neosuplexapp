// ==========================================
// CONFIGURACIÓN, UTILIDADES Y CLIENTE API
// ==========================================
const API_BASE = window.location.protocol === 'file:'
    ? 'http://localhost:3000/api'
    : '/api';
const FALLBACK_IMAGE = 'https://res.cloudinary.com/dtxnm8mw/image/upload/v1797368126/Gemini_Generated_Image_8acde9fae03fe452.png';

let listaCompletaProductos = [];

function escapeHtml(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearPrecio(valor) {
    return Number(valor || 0).toLocaleString('es-AR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

async function fetchProductos() {
    let respuesta;
    try {
        respuesta = await fetch(`${API_BASE}/productos`);
    } catch (err) {
        if (window.location.protocol === 'file:') {
            throw new Error('Abriste el archivo directamente (file://) y el servidor local no está corriendo. Ejecuta "npm run dev" y abre http://localhost:3000');
        }
        throw err;
    }
    if (!respuesta.ok) {
        const errData = await respuesta.json().catch(() => ({}));
        throw new Error(errData.error || `Error HTTP ${respuesta.status}`);
    }
    const productos = await respuesta.json();
    listaCompletaProductos = productos;
    return productos;
}

async function fetchProductoPorId(id) {
    const respuesta = await fetch(`${API_BASE}/productos/${id}`);
    if (!respuesta.ok) return null;
    return await respuesta.json();
}
