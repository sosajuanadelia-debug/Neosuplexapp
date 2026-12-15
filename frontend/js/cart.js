// ==========================================
// CARRITO Y CHECKOUT (MERCADO PAGO + CRIPTOMONEDAS)
// ==========================================
let carrito = cargarCarritoNormalizado();
let metodoPagoActivo = 'mercadopago';
let monedaCriptoActiva = 'USDT';
let datosCotizacionCripto = null;

function calcularTotalCarrito() {
    return carrito.reduce((acc, item) => acc + Number(item.precio || 0) * (item.cantidad || 1), 0);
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
        contenedorCarrito.innerHTML = "<p class='cart-empty-msg'>Tu carrito está vacío.</p>";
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
                <div class="cart-item-info">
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
    const cryptoTotalArs = document.getElementById('crypto-total-ars');
    if (cryptoTotalArs) cryptoTotalArs.innerText = '$' + formatearPrecio(total);
    actualizarBotonFinalizar();
    actualizarVistaCripto();
}

function actualizarBotonFinalizar() {
    const btnFinalizar = document.getElementById('btn-finalizar');
    if (!btnFinalizar) return;
    const total = calcularTotalCarrito();

    if (metodoPagoActivo === 'cripto') {
        btnFinalizar.className = 'btn-crypto';
        btnFinalizar.innerHTML = `<i class="fab fa-bitcoin"></i> Confirmar Pedido con ${monedaCriptoActiva}`;
    } else {
        btnFinalizar.className = 'btn-mp';
        btnFinalizar.innerHTML = `<i class="fas fa-wallet"></i> Pagar con Mercado Pago ($${formatearPrecio(total)})`;
    }
}

function seleccionarMetodoPago(metodo) {
    metodoPagoActivo = metodo === 'cripto' ? 'cripto' : 'mercadopago';
    mostrarErrorCheckout('');

    document.getElementById('card-metodo-mp')?.classList.toggle('active', metodoPagoActivo === 'mercadopago');
    document.getElementById('card-metodo-cripto')?.classList.toggle('active', metodoPagoActivo === 'cripto');

    const panelMp = document.getElementById('panel-mercadopago');
    const panelCripto = document.getElementById('panel-cripto');
    if (panelMp) panelMp.style.display = metodoPagoActivo === 'mercadopago' ? 'block' : 'none';
    if (panelCripto) panelCripto.style.display = metodoPagoActivo === 'cripto' ? 'block' : 'none';

    actualizarBotonFinalizar();

    if (metodoPagoActivo === 'cripto') {
        cargarCotizacionCripto();
    }
}

async function cargarCotizacionCripto() {
    if (!datosCotizacionCripto) {
        try {
            const res = await fetch(`${API_BASE}/cripto`);
            const data = await res.json();
            if (res.ok && data.ok) {
                datosCotizacionCripto = data;
            }
        } catch (err) {
            console.error('Error al cargar cotización cripto:', err);
        }
    }
    actualizarVistaCripto();
}

function seleccionarMonedaCripto(moneda) {
    monedaCriptoActiva = moneda;
    document.querySelectorAll('.crypto-coin-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.coin === moneda);
    });
    actualizarVistaCripto();
    actualizarBotonFinalizar();
}

function actualizarVistaCripto() {
    if (!datosCotizacionCripto) return;
    const totalArs = calcularTotalCarrito();
    const rate = Number(datosCotizacionCripto.rates?.[monedaCriptoActiva] || 1);
    const wallet = datosCotizacionCripto.wallets?.[monedaCriptoActiva];
    if (!wallet) return;

    const decimales = monedaCriptoActiva === 'USDT' ? 2 : 6;
    const montoCripto = (totalArs / rate).toFixed(decimales);

    const arsEl = document.getElementById('crypto-total-ars');
    const labelEl = document.getElementById('crypto-coin-label');
    const coinEl = document.getElementById('crypto-total-coin');
    const netEl = document.getElementById('crypto-network-name');
    const addrEl = document.getElementById('crypto-wallet-address');
    const qrEl = document.getElementById('crypto-qr');
    const demoEl = document.getElementById('crypto-demo-note');

    if (arsEl) arsEl.innerText = '$' + formatearPrecio(totalArs);
    if (labelEl) labelEl.innerText = `Monto estimado en ${monedaCriptoActiva}`;
    if (coinEl) coinEl.innerText = `${montoCripto} ${monedaCriptoActiva}`;
    if (netEl) netEl.innerText = wallet.red;
    if (addrEl) addrEl.innerText = wallet.address;
    if (demoEl) demoEl.style.display = wallet.demo ? 'block' : 'none';
    if (qrEl) {
        qrEl.src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(wallet.address)}`;
    }
}

async function copiarWalletCripto() {
    const addr = document.getElementById('crypto-wallet-address')?.innerText?.trim();
    if (!addr) return;
    try {
        await navigator.clipboard.writeText(addr);
        alert('¡Dirección de billetera copiada al portapapeles!');
    } catch {
        alert(`Copia esta dirección: ${addr}`);
    }
}

function mostrarErrorCheckout(mensaje) {
    const box = document.getElementById('checkout-error');
    if (box) {
        box.innerText = mensaje;
        box.style.display = mensaje ? 'block' : 'none';
    } else if (mensaje) {
        alert(mensaje);
    }
}

function usuarioTieneSesionIniciada() {
    return Boolean(localStorage.getItem('neosuplex_token'));
}

function mostrarBannerSesionCheckout() {
    const banner = document.getElementById('checkout-session-banner');
    if (!banner) return;

    if (!usuarioTieneSesionIniciada()) {
        banner.style.display = 'none';
        return;
    }

    const nombre = localStorage.getItem('neosuplex_nombre') || '';
    const email = localStorage.getItem('neosuplex_email') || '';
    const etiqueta = nombre ? `${nombre} (${email})` : email;
    banner.innerHTML = `<i class="fas fa-user-check" style="color:var(--color-primary); margin-right:8px;"></i> Sesión iniciada como <strong>${escapeHtml(etiqueta)}</strong> · Sumarás puntos automáticamente y pasaremos directo al pago.`;
    banner.style.display = 'block';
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
    const telefono = document.getElementById('checkout-telefono')?.value.trim() || '';
    const direccion = document.getElementById('checkout-direccion')?.value.trim();
    const cp = document.getElementById('checkout-cp')?.value.trim();

    if (!nombre || !apellido || !email || !direccion || !cp) {
        mostrarErrorCheckout('Por favor completa todos los datos de envío antes de continuar.');
        return;
    }

    if (typeof guardarDatosEnvioUsuario === 'function') {
        guardarDatosEnvioUsuario({ nombre, apellido, email, telefono, direccion, codigoPostal: cp });
    }

    // Si ya tiene sesión iniciada, seleccionamos Cliente y saltamos directo al Paso 3 (Pago)
    if (usuarioTieneSesionIniciada()) {
        const radioCliente = document.querySelector('input[name="rol"][value="cliente"]');
        if (radioCliente) radioCliente.checked = true;
        document.getElementById('paso-1').style.display = 'none';
        document.getElementById('paso-2').style.display = 'none';
        document.getElementById('paso-3').style.display = 'block';
        window.scrollTo(0, 0);
        return;
    }

    document.getElementById('paso-1').style.display = 'none';
    document.getElementById('paso-2').style.display = 'block';
    document.getElementById('paso-3').style.display = 'none';
    window.scrollTo(0, 0);
}

function volverDesdePaso3() {
    if (usuarioTieneSesionIniciada()) {
        irPaso1();
    } else {
        mostrarErrorCheckout('');
        document.getElementById('paso-1').style.display = 'none';
        document.getElementById('paso-2').style.display = 'block';
        document.getElementById('paso-3').style.display = 'none';
        window.scrollTo(0, 0);
    }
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

    if (metodoPagoActivo === 'cripto') {
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Registrando pedido en ${monedaCriptoActiva}...`;
        btn.disabled = true;

        try {
            const txHash = document.getElementById('crypto-tx-hash')?.value.trim() || '';
            const res = await fetch(`${API_BASE}/cripto`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...payload,
                    moneda: monedaCriptoActiva,
                    txHash
                })
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'No se pudo registrar el pedido con criptomonedas.');
            }

            carrito = [];
            localStorage.removeItem('miCarrito');
            actualizarContador();

            ['paso-1', 'paso-2', 'paso-3'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = 'none';
            });

            const contenedorResultado = document.getElementById('resultado-pago');
            if (contenedorResultado) {
                contenedorResultado.innerHTML = `
                    <div class="checkout-form text-center mp-result-success">
                        <i class="fab fa-bitcoin mp-result-icon" style="color:#f59e0b;"></i>
                        <h2>¡Pedido #${escapeHtml(data.pedidoId)} registrado con ${escapeHtml(data.moneda)}!</h2>
                        <p class="mp-result-detail">
                            Envía <strong>${escapeHtml(data.montoCripto)} ${escapeHtml(data.moneda)}</strong> por red <strong>${escapeHtml(data.red)}</strong> a la billetera:<br>
                            <code style="display:inline-block;margin-top:8px;padding:6px 10px;background:#111;border:1px solid #333;border-radius:6px;color:#34d399;word-break:break-all;">${escapeHtml(data.wallet)}</code>
                        </p>
                        ${data.txHash ? `<p style="font-size:13px;color:var(--color-text-dull);margin-bottom:16px;">TxID informado: <code>${escapeHtml(data.txHash)}</code></p>` : ''}
                        <div class="checkout-actions">
                            <a href="productos.html" class="btn-blue">Seguir comprando</a>
                            <a href="index.html" class="btn-white-outline">Ir al Inicio</a>
                        </div>
                    </div>
                `;
                contenedorResultado.style.display = 'block';
                window.scrollTo(0, 0);
            }
        } catch (err) {
            mostrarErrorCheckout(err.message);
            btn.innerHTML = textoOriginal;
            btn.disabled = false;
        }
        return;
    }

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

        carrito = [];
        localStorage.removeItem('miCarrito');
        actualizarContador();

        const linkCard = document.getElementById('mp-link-generado');
        const linkMsg = document.getElementById('mp-link-mensaje');
        const linkAnchor = document.getElementById('mp-link-anchor');
        if (linkCard && linkMsg && linkAnchor) {
            linkMsg.innerText = `Pedido #${data.pedidoId} registrado por $${formatearPrecio(data.total)}. Redirigiendo a Mercado Pago (Cuenta de prueba)...`;
            linkAnchor.href = data.checkoutUrl;
            linkCard.style.display = 'block';
        }

        btn.innerHTML = '<i class="fas fa-check-circle"></i> Link de Mercado Pago generado';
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
            <i class="fas ${icono} mp-result-icon"></i>
            <h2>${titulo}</h2>
            <p class="mp-result-detail">${detalle}</p>
            <div class="checkout-actions">
                <a href="productos.html" class="btn-blue">Seguir comprando</a>
                <a href="index.html" class="btn-white-outline">Ir al Inicio</a>
            </div>
        </div>
    `;
    contenedorResultado.style.display = 'block';
}
