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

let carruselDestacadosTimer = null;

function inicializarCarruselDestacados(items) {
    const wrapper = document.getElementById('carrusel-destacados');
    const track = document.getElementById('carrusel-destacados-track');
    const dotsContainer = document.getElementById('carrusel-destacados-dots');
    const btnPrev = document.getElementById('carrusel-prev');
    const btnNext = document.getElementById('carrusel-next');
    if (!wrapper || !track || items.length === 0) return;

    const INTERVALO_MS = 8000;
    const GAP_PX = 22;
    const totalReales = items.length;

    // Clonar las primeras 4 tarjetas al final para un deslizamiento horizontal infinito y fluido
    const clones = totalReales > 4 ? items.slice(0, 4) : [];
    const listaRender = [...items, ...clones];
    dibujarTarjetas(listaRender, track);

    if (totalReales <= 4) {
        if (btnPrev) btnPrev.style.display = 'none';
        if (btnNext) btnNext.style.display = 'none';
        if (dotsContainer) dotsContainer.innerHTML = '';
        return;
    }

    let indiceActual = 0;
    let enTransicion = false;

    if (dotsContainer) {
        dotsContainer.innerHTML = '';
        for (let i = 0; i < totalReales; i++) {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = `carousel-dot${i === 0 ? ' active' : ''}`;
            dot.setAttribute('aria-label', `Ver destacado ${i + 1}`);
            dot.onclick = () => {
                irAIndice(i, true);
                reiniciarAutoSlide();
            };
            dotsContainer.appendChild(dot);
        }
    }

    function actualizarDots(idx) {
        if (!dotsContainer) return;
        const realIdx = ((idx % totalReales) + totalReales) % totalReales;
        dotsContainer.querySelectorAll('.carousel-dot').forEach((d, i) => {
            d.classList.toggle('active', i === realIdx);
        });
    }

    function obtenerPasoPx() {
        const card = track.querySelector('.product-card');
        if (!card) return 0;
        return card.getBoundingClientRect().width + GAP_PX;
    }

    function aplicarTransform(animado = true) {
        const paso = obtenerPasoPx();
        track.style.transition = animado ? 'transform 0.75s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
        track.style.transform = `translateX(-${indiceActual * paso}px)`;
    }

    function irAIndice(nuevoIndice, animado = true) {
        indiceActual = nuevoIndice;
        aplicarTransform(animado);
        actualizarDots(indiceActual);
    }

    function avanzar() {
        if (enTransicion) return;
        enTransicion = true;
        irAIndice(indiceActual + 1, true);
    }

    function retroceder() {
        if (enTransicion) return;
        enTransicion = true;
        if (indiceActual === 0) {
            indiceActual = totalReales;
            aplicarTransform(false);
            void track.offsetWidth;
        }
        irAIndice(indiceActual - 1, true);
    }

    track.addEventListener('transitionend', () => {
        if (indiceActual >= totalReales) {
            indiceActual = 0;
            aplicarTransform(false);
        }
        enTransicion = false;
    });

    function iniciarAutoSlide() {
        clearInterval(carruselDestacadosTimer);
        carruselDestacadosTimer = setInterval(avanzar, INTERVALO_MS);
    }

    function reiniciarAutoSlide() {
        iniciarAutoSlide();
    }

    if (btnNext) {
        btnNext.onclick = () => {
            avanzar();
            reiniciarAutoSlide();
        };
    }
    if (btnPrev) {
        btnPrev.onclick = () => {
            retroceder();
            reiniciarAutoSlide();
        };
    }

    wrapper.addEventListener('mouseenter', () => clearInterval(carruselDestacadosTimer));
    wrapper.addEventListener('mouseleave', iniciarAutoSlide);
    window.addEventListener('resize', () => aplicarTransform(false));

    aplicarTransform(false);
    iniciarAutoSlide();
}

async function cargarProductosDestacados() {
    const gridProductos = document.getElementById('carrusel-destacados-track') || document.querySelector('.product-grid');
    const detalleContainer = document.getElementById('detalle-producto-container');
    const controlesPaginacion = document.getElementById('controles-paginacion');
    if (!gridProductos || detalleContainer || controlesPaginacion) return;

    try {
        const productos = await fetchProductos();
        const marcados = productos.filter(p => p.destacado === true);
        const resto = productos.filter(p => p.destacado !== true);
        // Priorizamos los destacados y, si hay <= 4, completamos con el resto para que siempre se deslice mostrando 4
        const listaCarrusel = marcados.length > 4 ? marcados : [...marcados, ...resto];

        if (document.getElementById('carrusel-destacados')) {
            inicializarCarruselDestacados(listaCarrusel);
        } else {
            dibujarTarjetas(listaCarrusel.slice(0, 4), gridProductos);
        }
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
