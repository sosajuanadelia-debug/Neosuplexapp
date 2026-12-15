// ==========================================
// COMPONENTES COMPARTIDOS, INICIO Y ARRANQUE
// ==========================================
function dibujarTarjetas(arrayProductos, contenedor) {
    contenedor.innerHTML = '';
    arrayProductos.forEach(producto => {
        const precioFormateado = formatearPrecio(producto.precio);
        const sinStock = Number(producto.stock) <= 0;
        const urlDetalle = `/producto?id=${producto.id}`;

        contenedor.innerHTML += `
            <div class="product-card">
                <a href="${urlDetalle}" class="product-link">
                    <div class="product-img-container">
                        ${sinStock ? '<span class="badge-out-of-stock">Sin Stock</span>' : ''}
                        <img src="${escapeHtml(producto.imagenUrl)}" alt="${escapeHtml(producto.nombre)}" class="product-img product-image"
                             onerror="this.src='${FALLBACK_IMAGE}'">
                    </div>
                </a>
                <div class="product-info">
                    <span class="product-category">${escapeHtml(producto.categoria)} · ID #${producto.id}</span>
                    <a href="${urlDetalle}" class="product-link">
                        <h3 class="product-name">${escapeHtml(producto.nombre)}</h3>
                    </a>
                    <div class="product-footer">
                        <span class="product-price">$${precioFormateado}</span>
                        <button type="button" class="btn-add-cart" ${sinStock ? 'disabled' : ''}
                                title="${sinStock ? 'Agotado' : 'Agregar al carrito'}"
                                onclick="agregarAlCarritoPorId(${producto.id})">
                            <i class="fas fa-shopping-cart"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
}

function abrirModalPorId(idBuscado) {
    const producto = listaCompletaProductos.find(p => Number(p.id) === Number(idBuscado));
    if (!producto) return;

    const modal = document.getElementById('modal-producto');
    if (!modal) {
        window.location.href = `producto-detalle.html?id=${producto.id}`;
        return;
    }

    document.getElementById('modal-nombre').innerText = producto.nombre;
    document.getElementById('modal-precio').innerText = '$' + formatearPrecio(producto.precio);
    const modalImg = document.getElementById('modal-img');
    modalImg.src = producto.imagenUrl || FALLBACK_IMAGE;
    modalImg.onerror = () => { modalImg.src = FALLBACK_IMAGE; };
    document.getElementById('modal-categoria').innerText = producto.categoria;
    document.getElementById('modal-desc').innerText = producto.descripcion || 'Sin descripción disponible.';

    const contenedorStock = document.getElementById('modal-stock-status');
    const botonAgregar = document.getElementById('modal-btn-add');

    if (producto.stock > 0) {
        contenedorStock.innerHTML = `<i class="fas fa-check-circle"></i> En Stock (${producto.stock} disponibles)`;
        contenedorStock.className = 'modal-stock-status stock-in';
        botonAgregar.disabled = false;
        botonAgregar.style.opacity = '1';
        botonAgregar.onclick = () => {
            agregarAlCarritoPorId(producto.id);
            cerrarModal();
        };
    } else {
        contenedorStock.innerHTML = '<i class="fas fa-times-circle"></i> Agotado';
        contenedorStock.className = 'modal-stock-status stock-out';
        botonAgregar.disabled = true;
        botonAgregar.style.opacity = '0.5';
    }

    modal.style.display = 'flex';
}

function cerrarModal() {
    const modal = document.getElementById('modal-producto');
    if (modal) modal.style.display = 'none';
}

window.addEventListener('click', (event) => {
    const modal = document.getElementById('modal-producto');
    if (modal && event.target === modal) {
        cerrarModal();
    }
});

async function cargarProductosDestacados() {
    const gridProductos = document.querySelector('.product-grid');
    const detalleContainer = document.getElementById('detalle-producto-container');
    const controlesPaginacion = document.getElementById('controles-paginacion');
    if (!gridProductos || detalleContainer || controlesPaginacion) return;

    try {
        const productos = await fetchProductos();
        let destacados = productos.filter(p => p.destacado === true).slice(0, 4);
        if (destacados.length === 0) {
            destacados = productos.slice(0, 4);
        }
        dibujarTarjetas(destacados, gridProductos);
    } catch (error) {
        console.error('Error al cargar productos destacados:', error);
        gridProductos.innerHTML = `
            <p style="text-align:center; width:100%; grid-column: 1 / -1; color:#f87171; padding: 30px;">
                No se pudo cargar el catálogo (${escapeHtml(error.message)}).
            </p>
        `;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    actualizarHeaderSesion();
    autocompletarDatosCheckout();
    if (typeof mostrarBannerSesionCheckout === 'function') mostrarBannerSesionCheckout();
    actualizarContador();
    mostrarCarrito();
    manejarRetornoMercadoPago();
    inicializarLoginForm();
    cargarProductosDestacados();
});
