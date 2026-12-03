// ==========================================
// CONFIGURACIÓN Y ESTADO GLOBAL
// ==========================================
const API_BASE = '/api';
const FALLBACK_IMAGE = 'imagenes/Logo1.0.png';

let carrito = cargarCarritoNormalizado();
let listaCompletaProductos = [];
let listaFiltrada = [];
let paginaActual = 1;
const productosPorPagina = 8;

let filtroTexto = '';
let filtroCategoria = 'todos';
let filtroOrden = 'destacados';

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

function cargarCarritoNormalizado() {
    try {
        const raw = JSON.parse(localStorage.getItem('miCarrito')) || [];
        if (!Array.isArray(raw)) return [];
        const map = new Map();
        for (const item of raw) {
            if (!item || !item.nombre) continue;
            const key = item.id ? `id:${item.id}` : `name:${item.nombre}`;
            const cantidad = Math.max(1, Number.parseInt(item.cantidad ?? 1, 10) || 1);
            if (map.has(key)) {
                map.get(key).cantidad += cantidad;
            } else {
                map.set(key, {
                    id: item.id ?? null,
                    nombre: item.nombre,
                    precio: Number(item.precio || 0),
                    imagen: item.imagen || FALLBACK_IMAGE,
                    cantidad
                });
            }
        }
        return Array.from(map.values());
    } catch {
        return [];
    }
}

function guardarCarrito() {
    localStorage.setItem('miCarrito', JSON.stringify(carrito));
}

// ==========================================
// SESIÓN EN HEADER
// ==========================================
function actualizarHeaderSesion() {
    const role = localStorage.getItem('neosuplex_role');
    const token = localStorage.getItem('neosuplex_token');
    const loginBtns = document.querySelectorAll('a[href="login.html"].btn-blue');

    if (token && role === 'proveedor') {
        loginBtns.forEach(btn => {
            btn.href = 'proveedor.html';
            btn.innerHTML = '<i class="fas fa-boxes"></i> Panel Proveedor';
        });
    } else if (token && role === 'cliente') {
        loginBtns.forEach(btn => {
            btn.href = '#';
            btn.innerHTML = '<i class="fas fa-sign-out-alt"></i> Cerrar Sesión';
            btn.onclick = (e) => {
                e.preventDefault();
                cerrarSesionUsuario();
            };
        });
    }
}

function cerrarSesionUsuario() {
    localStorage.removeItem('neosuplex_token');
    localStorage.removeItem('neosuplex_role');
    localStorage.removeItem('neosuplex_email');
    localStorage.removeItem('esProveedor');
    window.location.href = 'index.html';
}

// ==========================================
// LÓGICA DEL CARRITO
// ==========================================
function agregarAlCarritoPorId(idProducto) {
    const producto = listaCompletaProductos.find(p => Number(p.id) === Number(idProducto));
    if (!producto) return;
    if (producto.stock <= 0) {
        alert('Este producto está agotado.');
        return;
    }

    const existente = carrito.find(item => Number(item.id) === Number(producto.id));
    if (existente) {
        if (existente.cantidad >= producto.stock) {
            alert(`Solo hay ${producto.stock} unidades disponibles de ${producto.nombre}.`);
            return;
        }
        existente.cantidad += 1;
    } else {
        carrito.push({
            id: producto.id,
            nombre: producto.nombre,
            precio: Number(producto.precio),
            imagen: producto.imagenUrl || FALLBACK_IMAGE,
            cantidad: 1
        });
    }

    guardarCarrito();
    actualizarContador();
    alert(`¡${producto.nombre} se agregó al carrito!`);
}

// Compatibilidad con llamadas directas anteriores
function agregarAlCarrito(nombreProducto, precioProducto, imagenProducto, idProducto = null) {
    if (idProducto !== null) {
        const encontrado = listaCompletaProductos.find(p => Number(p.id) === Number(idProducto));
        if (encontrado) return agregarAlCarritoPorId(idProducto);
    }

    const existente = carrito.find(item =>
        (idProducto && Number(item.id) === Number(idProducto)) || item.nombre === nombreProducto
    );
    if (existente) {
        existente.cantidad += 1;
    } else {
        carrito.push({
            id: idProducto,
            nombre: nombreProducto,
            precio: Number(precioProducto),
            imagen: imagenProducto || FALLBACK_IMAGE,
            cantidad: 1
        });
    }
    guardarCarrito();
    actualizarContador();
    alert(`¡${nombreProducto} se agregó al carrito!`);
}

function cambiarCantidadCarrito(indice, delta) {
    const item = carrito[indice];
    if (!item) return;
    item.cantidad += delta;
    if (item.cantidad <= 0) {
        carrito.splice(indice, 1);
    }
    guardarCarrito();
    actualizarContador();
    mostrarCarrito();
}

function eliminarDelCarrito(indice) {
    carrito.splice(indice, 1);
    guardarCarrito();
    actualizarContador();
    mostrarCarrito();
}

function actualizarContador() {
    const totalUnidades = carrito.reduce((acc, item) => acc + (item.cantidad || 1), 0);
    const contadores = document.getElementsByClassName('cart-count');
    for (let i = 0; i < contadores.length; i++) {
        contadores[i].innerText = totalUnidades;
    }
}

function mostrarCarrito() {
    const contenedorCarrito = document.getElementById('lista-carrito');
    const contenedorTotal = document.getElementById('total-pagar');
    const contenedorMpTotal = document.getElementById('mp-total-resumen');
    const btnFinalizar = document.getElementById('btn-finalizar');

    if (!contenedorCarrito) return;

    contenedorCarrito.innerHTML = '';
    let total = 0;

    if (carrito.length === 0) {
        contenedorCarrito.innerHTML = "<p style='padding:20px; text-align:center; color: var(--color-text-dull);'>Tu carrito está vacío.</p>";
        if (contenedorTotal) contenedorTotal.innerText = '$0,00';
        if (contenedorMpTotal) contenedorMpTotal.innerText = '$0,00';
        if (btnFinalizar) btnFinalizar.innerHTML = '<i class="fas fa-wallet"></i> Pagar con Mercado Pago ($0,00)';
        return;
    }

    carrito.forEach((item, i) => {
        const subtotal = Number(item.precio) * (item.cantidad || 1);
        total += subtotal;
        contenedorCarrito.innerHTML += `
            <div class="cart-item">
                <img src="${escapeHtml(item.imagen)}" alt="${escapeHtml(item.nombre)}" onerror="this.src='${FALLBACK_IMAGE}'">
                <div style="flex-grow: 1;">
                    <h4>${escapeHtml(item.nombre)}</h4>
                    <div class="qty-controls">
                        <button type="button" onclick="cambiarCantidadCarrito(${i}, -1)" class="btn-qty">-</button>
                        <span>${item.cantidad || 1}</span>
                        <button type="button" onclick="cambiarCantidadCarrito(${i}, 1)" class="btn-qty">+</button>
                    </div>
                </div>
                <p class="cart-price">$${formatearPrecio(subtotal)}</p>
                <button type="button" onclick="eliminarDelCarrito(${i})" class="btn-remove" aria-label="Eliminar">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
    });

    if (contenedorTotal) contenedorTotal.innerText = '$' + formatearPrecio(total);
    if (contenedorMpTotal) contenedorMpTotal.innerText = '$' + formatearPrecio(total);
    if (btnFinalizar) btnFinalizar.innerHTML = `<i class="fas fa-wallet"></i> Pagar con Mercado Pago ($${formatearPrecio(total)})`;
}

// ==========================================
// CONEXIÓN CON API (VERCEL + SUPABASE)
// ==========================================
async function obtenerProductosDesdeBackend() {
    const gridProductos = document.querySelector('.product-grid');
    const detalleContainer = document.getElementById('detalle-producto-container');
    if (!gridProductos && !detalleContainer) return;

    try {
        const respuesta = await fetch(`${API_BASE}/productos`);
        if (!respuesta.ok) {
            const errData = await respuesta.json().catch(() => ({}));
            throw new Error(errData.error || `Error HTTP ${respuesta.status}`);
        }

        listaCompletaProductos = await respuesta.json();
        listaFiltrada = [...listaCompletaProductos];

        if (detalleContainer) {
            await renderizarPaginaDetalle();
            return;
        }

        const controlesPaginacion = document.getElementById('controles-paginacion');

        if (!controlesPaginacion) {
            // INICIO: Solo destacados, máximo 4 (si no hay marcados, muestra los 4 primeros)
            let destacados = listaCompletaProductos.filter(p => p.destacado === true).slice(0, 4);
            if (destacados.length === 0) {
                destacados = listaCompletaProductos.slice(0, 4);
            }
            dibujarTarjetas(destacados, gridProductos);
        } else {
            // CATÁLOGO: Inicializar buscador, filtros, orden y URL params
            inicializarBuscador();
            inicializarFiltros();
            inicializarOrdenamiento();

            const params = new URLSearchParams(window.location.search);
            const categoriaUrl = params.get('categoria');
            if (categoriaUrl) {
                activarCategoriaDesdeUrl(categoriaUrl);
            } else {
                aplicarFiltrosYOrden();
            }
        }
    } catch (error) {
        console.error('Error al cargar productos:', error);
        if (gridProductos) {
            gridProductos.innerHTML = `
                <p style="text-align:center; width:100%; grid-column: 1 / -1; color:#f87171; padding: 30px;">
                    No se pudo cargar el catálogo (${escapeHtml(error.message)}).
                </p>
            `;
        }
    }
}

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

// ==========================================
// PÁGINA DE DETALLE DINÁMICA (/producto?id=...)
// ==========================================
async function renderizarPaginaDetalle() {
    const params = new URLSearchParams(window.location.search);
    const idParam = Number.parseInt(params.get('id'), 10);

    let producto = null;
    if (Number.isInteger(idParam) && idParam > 0) {
        producto = listaCompletaProductos.find(p => Number(p.id) === idParam) || null;
        if (!producto) {
            try {
                const res = await fetch(`${API_BASE}/productos/${idParam}`);
                if (res.ok) producto = await res.json();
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
            stockEl.className = 'modal-stock-status stock-in';
        } else {
            stockEl.innerHTML = '<i class="fas fa-times-circle"></i> Agotado';
            stockEl.className = 'modal-stock-status stock-out';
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

// ==========================================
// FILTROS, BÚSQUEDA, ORDEN Y PAGINACIÓN
// ==========================================
function aplicarFiltrosYOrden() {
    listaFiltrada = listaCompletaProductos.filter(p => {
        const coincideTexto = !filtroTexto || p.nombre.toLowerCase().includes(filtroTexto);
        const catProd = (p.categoria || '').toLowerCase();
        const coincideCategoria = filtroCategoria === 'todos' ||
            catProd.includes(filtroCategoria) ||
            filtroCategoria.includes(catProd);
        return coincideTexto && coincideCategoria;
    });

    if (filtroOrden === 'menor-mayor') {
        listaFiltrada.sort((a, b) => a.precio - b.precio);
    } else if (filtroOrden === 'mayor-menor') {
        listaFiltrada.sort((a, b) => b.precio - a.precio);
    } else {
        listaFiltrada.sort((a, b) => Number(b.destacado) - Number(a.destacado) || a.id - b.id);
    }

    mostrarPagina(1);
}

function mostrarPagina(numeroPagina) {
    paginaActual = numeroPagina;
    const inicio = (paginaActual - 1) * productosPorPagina;
    const fin = inicio + productosPorPagina;
    const productosPagina = listaFiltrada.slice(inicio, fin);

    const gridProductos = document.querySelector('.product-grid');
    const mensajeSinStock = document.getElementById('mensaje-sin-stock');
    const contadorTexto = document.getElementById('contador-productos');

    if (contadorTexto) {
        contadorTexto.innerText = `Mostrando ${productosPagina.length} de ${listaFiltrada.length} productos`;
    }

    if (productosPagina.length === 0) {
        gridProductos.innerHTML = '';
        if (mensajeSinStock) mensajeSinStock.style.display = 'block';
    } else {
        if (mensajeSinStock) mensajeSinStock.style.display = 'none';
        dibujarTarjetas(productosPagina, gridProductos);
    }

    actualizarBotonesPaginacion();
}

function cambiarPagina(direccion) {
    const totalPaginas = Math.ceil(listaFiltrada.length / productosPorPagina);
    const nuevaPagina = paginaActual + direccion;
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
        mostrarPagina(nuevaPagina);
        window.scrollTo({ top: 150, behavior: 'smooth' });
    }
}

function actualizarBotonesPaginacion() {
    const totalPaginas = Math.ceil(listaFiltrada.length / productosPorPagina);
    const infoPagina = document.getElementById('info-pagina');
    const btnAnterior = document.getElementById('btn-anterior');
    const btnSiguiente = document.getElementById('btn-siguiente');

    if (infoPagina) infoPagina.innerText = `Página ${paginaActual} de ${totalPaginas || 1}`;
    if (btnAnterior) btnAnterior.disabled = (paginaActual === 1);
    if (btnSiguiente) btnSiguiente.disabled = (paginaActual >= totalPaginas || totalPaginas === 0);
}

function inicializarBuscador() {
    const inputBuscador = document.getElementById('buscador-productos');
    if (!inputBuscador) return;

    inputBuscador.oninput = function () {
        filtroTexto = this.value.toLowerCase().trim();
        aplicarFiltrosYOrden();
    };
}

function inicializarFiltros() {
    const botonesFiltro = document.querySelectorAll('.categories-pills .pill');
    botonesFiltro.forEach(boton => {
        boton.onclick = function () {
            botonesFiltro.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            filtroCategoria = (this.dataset.categoria || this.innerText).trim().toLowerCase();
            aplicarFiltrosYOrden();
        };
    });
}

function activarCategoriaDesdeUrl(categoriaUrl) {
    const objetivo = categoriaUrl.trim().toLowerCase();
    const botonesFiltro = document.querySelectorAll('.categories-pills .pill');
    let encontrado = false;
    botonesFiltro.forEach(boton => {
        const valor = (boton.dataset.categoria || boton.innerText).trim().toLowerCase();
        if (valor === objetivo || valor.includes(objetivo) || objetivo.includes(valor)) {
            botonesFiltro.forEach(b => b.classList.remove('active'));
            boton.classList.add('active');
            filtroCategoria = valor;
            encontrado = true;
        }
    });
    if (!encontrado) filtroCategoria = objetivo;
    aplicarFiltrosYOrden();
}

function inicializarOrdenamiento() {
    const select = document.getElementById('ordenar-productos');
    if (!select) return;

    select.onchange = function () {
        filtroOrden = this.value;
        aplicarFiltrosYOrden();
    };
}

// ==========================================
// MODAL DE PRODUCTO
// ==========================================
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

window.onclick = function (event) {
    const modal = document.getElementById('modal-producto');
    if (modal && event.target === modal) {
        cerrarModal();
    }
};

// ==========================================
// NEOBOT CHAT (CONECTADO A n8n VÍA /api/chat)
// ==========================================
function toggleChat() {
    const chat = document.getElementById('chat-window');
    if (!chat) return;
    chat.style.display = (chat.style.display === 'none' || chat.style.display === '') ? 'flex' : 'none';
}

function getChatSessionId() {
    let sessionId = localStorage.getItem('neosuplex_chat_session');
    if (!sessionId) {
        const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionId = `web-${rand}`;
        localStorage.setItem('neosuplex_chat_session', sessionId);
    }
    return sessionId;
}

function formatearMensajeChat(texto) {
    const seguro = escapeHtml(texto);
    const conLinks = seguro.replace(
        /(https?:\/\/[^\s<>"')]+)/gi,
        (url) => `<a href="${url}" style="color:#34d399;text-decoration:underline;word-break:break-all;font-weight:600;">${url}</a>`
    );
    return conLinks.replace(/\n/g, '<br>');
}

function respuestaLocalFallback(message) {
    if (message.includes('envio') || message.includes('envío') || message.includes('costo')) {
        return 'Hacemos envíos a todo el país. ¡En Mendoza entregamos en 24hs! Si tu compra supera los $50.000, el envío es GRATIS.';
    }
    if (message.includes('proteina') || message.includes('proteína') || message.includes('suplemento') || message.includes('recomendar')) {
        return '¡Claro! Si buscas ganar masa, te recomiendo la Whey Protein de ENA. Si eres vegano, tenemos la opción Plant Based. ¿Buscas algo específico?';
    }
    if (message.includes('pago') || message.includes('tarjeta') || message.includes('pagar') || message.includes('mercado')) {
        return 'Aceptamos pagos con Mercado Pago. Puedes completar tu compra directamente desde el carrito.';
    }
    if (message.includes('horario') || message.includes('abierto')) {
        return 'Nuestra tienda online funciona las 24hs. La atención al cliente es de Lunes a Viernes de 09:00 a 18:00.';
    }
    if (message.includes('creatina')) {
        return 'Actualmente tenemos stock de Creatina Star Nutrition. Es una de las más puras del mercado para mejorar tu potencia.';
    }
    if (message.includes('hola') || message.includes('buenos dias')) {
        return '¡Hola! Bienvenido a NeoSuplex. ¿En qué te puedo asesorar hoy?';
    }
    return 'En este momento nuestro asistente inteligente no está disponible, pero puedes consultar el catálogo o escribirnos más tarde.';
}

document.getElementById('chat-input')?.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') sendMessage();
});

let chatEnviando = false;

async function sendMessage() {
    if (chatEnviando) return;
    const input = document.getElementById('chat-input');
    const content = document.getElementById('chat-content');
    if (!input || !content) return;

    const rawText = input.value.trim();
    const message = rawText.toLowerCase();
    if (message === '') return;

    chatEnviando = true;
    input.value = '';
    input.disabled = true;

    content.innerHTML += `<p style="background: #10b981; color: black; padding: 8px 10px; border-radius: 8px; align-self: flex-end; max-width: 82%; word-break: break-word;">${escapeHtml(rawText)}</p>`;

    const typingEl = document.createElement('p');
    typingEl.style.cssText = 'background: #222; color: #aaa; padding: 8px 10px; border-radius: 8px; align-self: flex-start; max-width: 82%; font-style: italic;';
    typingEl.innerText = 'NeoBot está escribiendo...';
    content.appendChild(typingEl);
    content.scrollTop = content.scrollHeight;

    try {
        const res = await fetch(`${API_BASE}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: rawText,
                sessionId: getChatSessionId()
            })
        });

        const data = await res.json().catch(() => ({}));
        let replyText = '';

        if (res.ok && data.reply) {
            replyText = data.reply;
        } else {
            console.warn('[NeoBot] Usando respuesta local de respaldo:', data.error || res.status);
            replyText = respuestaLocalFallback(message);
        }

        typingEl.style.fontStyle = 'normal';
        typingEl.style.color = '#eee';
        typingEl.innerHTML = formatearMensajeChat(replyText);
    } catch (err) {
        console.warn('[NeoBot] Error de red, usando respaldo local:', err);
        typingEl.style.fontStyle = 'normal';
        typingEl.style.color = '#eee';
        typingEl.innerHTML = formatearMensajeChat(respuestaLocalFallback(message));
    } finally {
        chatEnviando = false;
        input.disabled = false;
        input.focus();
        content.scrollTop = content.scrollHeight;
    }
}

// ==========================================
// CHECKOUT REAL CON SUPABASE (/api/pedidos)
// ==========================================
function mostrarErrorCheckout(mensaje) {
    const box = document.getElementById('checkout-error');
    if (box) {
        box.innerText = mensaje;
        box.style.display = mensaje ? 'block' : 'none';
    } else if (mensaje) {
        alert(mensaje);
    }
}

function irPaso1() {
    mostrarErrorCheckout('');
    document.getElementById('paso-1').style.display = 'block';
    document.getElementById('paso-2').style.display = 'none';
    document.getElementById('paso-3').style.display = 'none';
    window.scrollTo(0, 0);
}

function irPaso2() {
    mostrarErrorCheckout('');
    if (carrito.length === 0) {
        alert('Tu carrito está vacío. ¡Agrega algún suplemento primero!');
        return;
    }

    const nombre = document.getElementById('checkout-nombre')?.value.trim();
    const apellido = document.getElementById('checkout-apellido')?.value.trim();
    const email = document.getElementById('checkout-email')?.value.trim();
    const direccion = document.getElementById('checkout-direccion')?.value.trim();
    const cp = document.getElementById('checkout-cp')?.value.trim();

    if (!nombre || !apellido || !email || !direccion || !cp) {
        mostrarErrorCheckout('Por favor completa todos los datos de envío antes de continuar.');
        return;
    }

    document.getElementById('paso-1').style.display = 'none';
    document.getElementById('paso-2').style.display = 'block';
    document.getElementById('paso-3').style.display = 'none';
    window.scrollTo(0, 0);
}

function irPaso3() {
    mostrarErrorCheckout('');
    document.getElementById('paso-2').style.display = 'none';
    document.getElementById('paso-3').style.display = 'block';
    window.scrollTo(0, 0);
}

async function finalizarCompra() {
    const btn = document.getElementById('btn-finalizar');
    const textoOriginal = btn.innerHTML;
    mostrarErrorCheckout('');

    const payload = {
        nombre: document.getElementById('checkout-nombre')?.value.trim(),
        apellido: document.getElementById('checkout-apellido')?.value.trim(),
        email: document.getElementById('checkout-email')?.value.trim(),
        direccion: document.getElementById('checkout-direccion')?.value.trim(),
        codigoPostal: document.getElementById('checkout-cp')?.value.trim(),
        tipoCliente: document.querySelector('input[name="rol"]:checked')?.value || 'invitado',
        items: carrito.map(item => ({
            id: item.id,
            cantidad: item.cantidad || 1
        }))
    };

    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando link de Mercado Pago...';
    btn.disabled = true;

    try {
        const res = await fetch(`${API_BASE}/mercadopago/preferencia`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error || 'No se pudo generar el link de pago de Mercado Pago.');
        }

        // Limpiamos carrito ya que el pedido quedó registrado en Supabase
        carrito = [];
        localStorage.removeItem('miCarrito');
        actualizarContador();

        // Mostramos el link de pago por si el navegador bloquea la redirección o el usuario desea abrirlo manualmente
        const linkCard = document.getElementById('mp-link-generado');
        const linkMsg = document.getElementById('mp-link-mensaje');
        const linkAnchor = document.getElementById('mp-link-anchor');
        if (linkCard && linkMsg && linkAnchor) {
            linkMsg.innerText = `Pedido #${data.pedidoId} registrado por $${formatearPrecio(data.total)}. Redirigiendo a Mercado Pago (Cuenta de prueba)...`;
            linkAnchor.href = data.checkoutUrl;
            linkCard.style.display = 'block';
        }

        btn.innerHTML = '<i class="fas fa-check-circle"></i> Link de Mercado Pago generado';

        // Redirigir automáticamente al Checkout Pro / link de cuenta de prueba de Mercado Pago
        window.location.href = data.checkoutUrl;
    } catch (err) {
        mostrarErrorCheckout(err.message);
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
    }
}

async function manejarRetornoMercadoPago() {
    const contenedorResultado = document.getElementById('resultado-pago');
    if (!contenedorResultado) return;

    const params = new URLSearchParams(window.location.search);
    const estadoPago = params.get('pago');
    const pedidoId = params.get('pedido');
    const paymentId = params.get('payment_id') || params.get('collection_id');

    if (!estadoPago) return;

    // Ocultar pasos del checkout
    ['paso-1', 'paso-2', 'paso-3'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    if (pedidoId && paymentId) {
        try {
            await fetch(`${API_BASE}/mercadopago/verificar?pedido=${encodeURIComponent(pedidoId)}&payment_id=${encodeURIComponent(paymentId)}`);
        } catch (err) {
            console.error('No se pudo verificar el pago al regresar:', err);
        }
    }

    let clase = 'mp-result-pending';
    let icono = 'fa-clock';
    let titulo = 'Pago pendiente de confirmación';
    let detalle = 'Tu pago en Mercado Pago quedó pendiente. Te avisaremos apenas se acredite.';

    if (estadoPago === 'aprobado') {
        clase = 'mp-result-success';
        icono = 'fa-check-circle';
        titulo = '¡Pago aprobado con Mercado Pago!';
        detalle = `Tu pedido ${pedidoId ? '#' + escapeHtml(pedidoId) : ''} fue confirmado correctamente.`;
        carrito = [];
        localStorage.removeItem('miCarrito');
        actualizarContador();
    } else if (estadoPago === 'fallido') {
        clase = 'mp-result-error';
        icono = 'fa-times-circle';
        titulo = 'El pago no se pudo completar';
        detalle = `El intento de pago en Mercado Pago fue rechazado o cancelado${pedidoId ? ' (Pedido #' + escapeHtml(pedidoId) + ')' : ''}. Puedes volver a intentarlo.`;
    }

    contenedorResultado.innerHTML = `
        <div class="checkout-form text-center ${clase}">
            <i class="fas ${icono}" style="font-size: 48px; margin-bottom: 16px;"></i>
            <h2>${titulo}</h2>
            <p style="color: var(--color-text-dull); margin: 12px 0 24px;">${detalle}</p>
            <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
                <a href="productos.html" class="btn-blue">Seguir comprando</a>
                <a href="index.html" class="btn-white-outline">Ir al Inicio</a>
            </div>
        </div>
    `;
    contenedorResultado.style.display = 'block';
}

// ==========================================
// INICIO AUTOMÁTICO
// ==========================================
actualizarHeaderSesion();
actualizarContador();
mostrarCarrito();
manejarRetornoMercadoPago();
obtenerProductosDesdeBackend();
