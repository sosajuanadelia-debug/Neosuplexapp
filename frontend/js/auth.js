// ==========================================
// SESIÓN EN HEADER Y LOGIN (login.html)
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

function inicializarLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) return;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const email = document.getElementById('email-login').value.trim();
        const password = document.getElementById('pass-login').value;
        const errorBox = document.getElementById('login-error');
        const btn = document.getElementById('btn-login');

        errorBox.style.display = 'none';
        btn.disabled = true;
        btn.innerText = 'Verificando...';

        try {
            const res = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'No se pudo iniciar sesión.');
            }

            localStorage.setItem('neosuplex_token', data.token);
            localStorage.setItem('neosuplex_role', data.role);
            localStorage.setItem('neosuplex_email', data.email);

            if (data.role === 'proveedor') {
                localStorage.setItem('esProveedor', 'true');
                window.location.href = 'proveedor.html';
            } else {
                localStorage.removeItem('esProveedor');
                window.location.href = 'index.html';
            }
        } catch (err) {
            errorBox.innerText = err.message;
            errorBox.style.display = 'block';
            btn.disabled = false;
            btn.innerText = 'Iniciar Sesión';
        }
    });
}
