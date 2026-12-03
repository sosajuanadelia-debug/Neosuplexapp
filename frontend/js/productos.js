// ==========================================
// CATÁLOGO: BÚSQUEDA, FILTROS Y PAGINACIÓN (productos.html)
// ==========================================
let listaFiltrada = [];
let paginaActual = 1;
const productosPorPagina = 8;

let filtroTexto = '';
let filtroCategoria = 'todos';
let filtroOrden = 'destacados';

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

async function inicializarCatalogo() {
    const gridProductos = document.querySelector('.product-grid');
    const controlesPaginacion = document.getElementById('controles-paginacion');
    if (!gridProductos || !controlesPaginacion) return;

    try {
        const productos = await fetchProductos();
        listaFiltrada = [...productos];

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
    } catch (error) {
        console.error('Error al cargar catálogo:', error);
        gridProductos.innerHTML = `
            <p style="text-align:center; width:100%; grid-column: 1 / -1; color:#f87171; padding: 30px;">
                No se pudo cargar el catálogo (${escapeHtml(error.message)}).
            </p>
        `;
    }
}

document.addEventListener('DOMContentLoaded', inicializarCatalogo);
