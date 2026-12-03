// ==========================================
// NEOBOT CHAT (CONECTADO A n8n VÍA /api/chat)
// ==========================================
let chatEnviando = false;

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

    content.innerHTML += `<p class="chat-msg-user">${escapeHtml(rawText)}</p>`;

    const typingEl = document.createElement('p');
    typingEl.className = 'chat-msg-typing';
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

        typingEl.className = 'chat-msg-bot';
        typingEl.innerHTML = formatearMensajeChat(replyText);
    } catch (err) {
        console.warn('[NeoBot] Error de red, usando respaldo local:', err);
        typingEl.className = 'chat-msg-bot';
        typingEl.innerHTML = formatearMensajeChat(respuestaLocalFallback(message));
    } finally {
        chatEnviando = false;
        input.disabled = false;
        input.focus();
        content.scrollTop = content.scrollHeight;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('chat-input')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });
});
