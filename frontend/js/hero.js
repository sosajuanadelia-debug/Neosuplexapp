// ==========================================
// HERO DINÁMICO CON DESTACADOS Y MOTIVACIÓN
// ==========================================
const HERO_FRASES = [
    {
        etiqueta: 'Impulso Diario',
        tituloHtml: 'Hoy es un gran día para <span>empezar el cambio</span>',
        frase: 'El progreso que tanto quieres empieza con una decisión hoy. Acompaña tu esfuerzo con el suplemento ideal para construir tu mejor versión.'
    },
    {
        etiqueta: 'Fuerza y Constancia',
        tituloHtml: 'Supera tus propios <span>límites hoy</span>',
        frase: 'Cada repetición extra cuenta cuando tienes el respaldo correcto. Potencia tu rendimiento y transforma la disciplina en resultados reales.'
    },
    {
        etiqueta: 'Recuperación Pro',
        tituloHtml: 'Cada esfuerzo merece <span>volver más fuerte</span>',
        frase: 'No se trata solo de entrenar duro, sino de recuperar mejor. Dale a tu cuerpo la nutrición que necesita para seguir avanzando cada día.'
    },
    {
        etiqueta: 'Energía y Enfoque',
        tituloHtml: 'Activa tu mente, <span>domina tu entreno</span>',
        frase: 'Los días en los que más cuesta son los que más te transforman. Enciende tu energía desde el primer minuto y entrena sin excusas.'
    }
];

const HERO_SLIDES_DEFAULT = [
    {
        id: null,
        nombre: 'Whey Protein ENA 1kg - Vainilla',
        categoria: 'Proteínas',
        precio: 48500,
        imagenUrl: 'imagenes/proteina-ena.png',
        stock: 25,
        ...HERO_FRASES[0]
    },
    {
        id: null,
        nombre: 'Creatina Monohidrato Star Nutrition 300g',
        categoria: 'Creatina',
        precio: 34900,
        imagenUrl: 'imagenes/creatina-star.png',
        stock: 30,
        ...HERO_FRASES[1]
    },
    {
        id: null,
        nombre: 'Aminoácidos BCAA + Electrolitos',
        categoria: 'Aminoácidos',
        precio: 27500,
        imagenUrl: 'imagenes/amino.png',
        stock: 18,
        ...HERO_FRASES[2]
    },
    {
        id: null,
        nombre: 'Pre-Entreno Explosivo 300g',
        categoria: 'Pre-Entrenos',
        precio: 31200,
        imagenUrl: 'imagenes/pre-entreno.png',
        stock: 15,
        ...HERO_FRASES[3]
    }
];

let heroSlides = [...HERO_SLIDES_DEFAULT];
let heroIndex = 0;
let heroTimer = null;
const HERO_INTERVAL_MS = 5500;

function seleccionarFraseParaProducto(producto, idx) {
    const cat = (producto.categoria || '').toLowerCase();
    if (cat.includes('prote')) return HERO_FRASES[0];
    if (cat.includes('creatin')) return HERO_FRASES[1];
    if (cat.includes('amino') || cat.includes('gluta')) return HERO_FRASES[2];
    if (cat.includes('pre')) return HERO_FRASES[3];
    return HERO_FRASES[idx % HERO_FRASES.length];
}

function renderizarDotsHero() {
    const dotsContainer = document.getElementById('hero-dots');
    if (!dotsContainer) return;

    dotsContainer.innerHTML = '';
    heroSlides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `hero-dot${i === heroIndex ? ' active' : ''}`;
        dot.setAttribute('aria-label', `Ver destacado ${i + 1}`);
        dot.onclick = () => {
            mostrarSlideHero(i);
            reiniciarAutoplayHero();
        };
        dotsContainer.appendChild(dot);
    });
}

function mostrarSlideHero(indice) {
    if (heroSlides.length === 0) return;
    heroIndex = (indice + heroSlides.length) % heroSlides.length;
    const slide = heroSlides[heroIndex];

    const textBox = document.getElementById('hero-text-box');
    const visualBox = document.getElementById('hero-visual-box');
    const badgeEl = document.getElementById('hero-badge');
    const titleEl = document.getElementById('hero-title');
    const quoteEl = document.getElementById('hero-quote');
    const prodNameEl = document.getElementById('hero-product-name');
    const prodPriceEl = document.getElementById('hero-product-price');
    const imgEl = document.getElementById('hero-product-img');
    const btnPrimary = document.getElementById('hero-btn-primary');
    const btnCart = document.getElementById('hero-btn-cart');

    if (textBox) {
        textBox.classList.remove('hero-anim-in');
        void textBox.offsetWidth;
        textBox.classList.add('hero-anim-in');
    }
    if (visualBox) {
        visualBox.classList.remove('hero-anim-in');
        void visualBox.offsetWidth;
        visualBox.classList.add('hero-anim-in');
    }

    if (badgeEl) {
        badgeEl.innerHTML = `<i class="fas fa-fire"></i> ${escapeHtml(slide.etiqueta)} · ${escapeHtml(slide.categoria || 'Destacado')}`;
    }
    if (titleEl) {
        titleEl.innerHTML = slide.tituloHtml;
    }
    if (quoteEl) {
        quoteEl.innerText = slide.frase;
    }
    if (prodNameEl) {
        prodNameEl.innerText = slide.nombre;
    }
    if (prodPriceEl) {
        prodPriceEl.innerText = '$' + formatearPrecio(slide.precio);
    }
    if (imgEl) {
        imgEl.src = slide.imagenUrl || FALLBACK_IMAGE;
        imgEl.alt = slide.nombre;
        imgEl.onerror = () => { imgEl.src = FALLBACK_IMAGE; };
    }

    if (btnPrimary) {
        if (slide.id) {
            btnPrimary.href = `/producto?id=${slide.id}`;
            btnPrimary.innerHTML = 'Ver Suplemento <i class="fas fa-arrow-right icon-right"></i>';
        } else {
            btnPrimary.href = `productos.html?categoria=${encodeURIComponent(slide.categoria || 'Todos')}`;
            btnPrimary.innerHTML = 'Ver Productos <i class="fas fa-arrow-right icon-right"></i>';
        }
    }

    if (btnCart) {
        if (slide.id) {
            btnCart.style.display = 'inline-flex';
            btnCart.disabled = Number(slide.stock) <= 0;
            btnCart.onclick = () => agregarAlCarritoPorId(slide.id);
        } else {
            btnCart.style.display = 'inline-flex';
            btnCart.disabled = false;
            btnCart.onclick = () => {
                window.location.href = 'productos.html';
            };
        }
    }

    document.querySelectorAll('.hero-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === heroIndex);
    });
}

function cambiarSlideHero(delta) {
    mostrarSlideHero(heroIndex + delta);
    reiniciarAutoplayHero();
}

function iniciarAutoplayHero() {
    detenerAutoplayHero();
    heroTimer = setInterval(() => {
        mostrarSlideHero(heroIndex + 1);
    }, HERO_INTERVAL_MS);
}

function detenerAutoplayHero() {
    if (heroTimer) {
        clearInterval(heroTimer);
        heroTimer = null;
    }
}

function reiniciarAutoplayHero() {
    iniciarAutoplayHero();
}

function actualizarHeroConProductos(productos) {
    if (!Array.isArray(productos) || productos.length === 0) return;

    const destacados = productos.filter(p => p.destacado === true && Number(p.stock) > 0);
    const origen = destacados.length > 0 ? destacados.slice(0, 4) : productos.slice(0, 4);
    if (origen.length === 0) return;

    heroSlides = origen.map((p, idx) => {
        const motivo = seleccionarFraseParaProducto(p, idx);
        return {
            id: p.id,
            nombre: p.nombre,
            categoria: p.categoria,
            precio: p.precio,
            imagenUrl: p.imagenUrl,
            stock: p.stock,
            etiqueta: motivo.etiqueta,
            tituloHtml: motivo.tituloHtml,
            frase: motivo.frase
        };
    });

    heroIndex = 0;
    renderizarDotsHero();
    mostrarSlideHero(0);
    reiniciarAutoplayHero();
}

document.addEventListener('DOMContentLoaded', () => {
    const heroSection = document.getElementById('hero-dinamico');
    if (!heroSection) return;

    renderizarDotsHero();
    mostrarSlideHero(0);
    iniciarAutoplayHero();

    heroSection.addEventListener('mouseenter', detenerAutoplayHero);
    heroSection.addEventListener('mouseleave', iniciarAutoplayHero);
});
