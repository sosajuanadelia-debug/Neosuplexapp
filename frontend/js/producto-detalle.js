// ==========================================
// PÁGINA DE DETALLE DE PRODUCTO (producto-detalle.html)
// ==========================================
async function renderizarPaginaDetalle() {
    const params = new URLSearchParams(window.location.search);
    const idParam = Number.parseInt(params.get('id'), 10);

    let producto = null;
    if (Number.isInteger(idParam) && idParam > 0) {
        producto = listaCompletaProductos.find(p => Number(p.id) === idParam) || null;
        if (!producto) {
            try {
                producto = await fetchProductoPorId(idParam);
            } catch {}
        }
    } else {
        producto = listaCompletaProductos[0] || null;
    }

    const titleEl = document.getElementById('detail-title');
    if (!producto) {
        if (titleEl) titleEl.innerText = 'Producto no encontrado';
        const descEl = document.getElementById('detail-description');
        if (descEl) descEl.innerText = 'El ID de producto solicitado no existe en el catálogo.';
        const btnAdd = document.getElementById('detail-add-cart');
        if (btnAdd) btnAdd.style.display = 'none';
        return;
    }

    document.title = `${producto.nombre} - Neosuplex`;

    const imgEl = document.getElementById('detail-img');
    const catEl = document.getElementById('detail-category');
    const idEl = document.getElementById('detail-id');
    const descEl = document.getElementById('detail-description');
    const priceEl = document.getElementById('detail-price');
    const stockEl = document.getElementById('detail-stock');
    const btnAdd = document.getElementById('detail-add-cart');

    if (imgEl) {
        imgEl.src = producto.imagenUrl || FALLBACK_IMAGE;
        imgEl.alt = producto.nombre;
        imgEl.onerror = () => { imgEl.src = FALLBACK_IMAGE; };
    }
    if (catEl) catEl.innerText = producto.categoria;
    if (idEl) idEl.innerText = `ID #${producto.id}`;
    if (titleEl) titleEl.innerText = producto.nombre;
    if (descEl) descEl.innerText = producto.descripcion || 'Suplemento deportivo de alta calidad.';
    if (priceEl) priceEl.innerText = '$' + formatearPrecio(producto.precio);

    if (stockEl) {
        if (producto.stock > 0) {
            stockEl.innerHTML = `<i class="fas fa-check-circle"></i> En Stock (${producto.stock} disponibles)`;
            stockEl.className = 'modal-stock-status stock-in detail-stock';
        } else {
            stockEl.innerHTML = '<i class="fas fa-times-circle"></i> Agotado';
            stockEl.className = 'modal-stock-status stock-out detail-stock';
        }
    }

    if (btnAdd) {
        btnAdd.disabled = producto.stock <= 0;
        btnAdd.onclick = () => agregarAlCarritoPorId(producto.id);
    }

    const relatedGrid = document.querySelector('.related-grid');
    if (relatedGrid) {
        const relacionados = listaCompletaProductos
            .filter(p => Number(p.id) !== Number(producto.id) && p.categoria.toLowerCase() === producto.categoria.toLowerCase())
            .slice(0, 4);
        const listaMostrar = relacionados.length > 0
            ? relacionados
            : listaCompletaProductos.filter(p => Number(p.id) !== Number(producto.id)).slice(0, 4);
        dibujarTarjetas(listaMostrar, relatedGrid);
    }
}

async function inicializarDetalleProducto() {
    const detalleContainer = document.getElementById('detalle-producto-container');
    if (!detalleContainer) return;

    try {
        await fetchProductos();
    } catch (error) {
        console.error('Error al cargar detalle:', error);
    }
    await renderizarPaginaDetalle();
}

document.addEventListener('DOMContentLoaded', inicializarDetalleProducto);
