// ==========================================
// SESIÓN EN HEADER, LOGIN Y REGISTRO (Supabase Auth: Email + Google)
// ==========================================
let supabaseAuthClient = null;

function actualizarHeaderSesion() {
    const role = localStorage.getItem('neosuplex_role');
    const token = localStorage.getItem('neosuplex_token');
    const nombre = localStorage.getItem('neosuplex_nombre') || '';
    const email = localStorage.getItem('neosuplex_email') || '';
    const loginBtns = document.querySelectorAll('a[href="login.html"].btn-blue');

    if (token && role === 'proveedor') {
        loginBtns.forEach(btn => {
            btn.href = 'proveedor.html';
            btn.innerHTML = '<i class="fas fa-boxes"></i> Panel Proveedor';
        });
    } else if (token && role === 'cliente') {
        const etiqueta = nombre || email.split('@')[0] || 'Mi Cuenta';
        loginBtns.forEach(btn => {
            btn.href = 'perfil.html';
            btn.onclick = null;
            btn.innerHTML = `<i class="fas fa-user-circle"></i> ${escapeHtml(etiqueta)}`;
        });
    }
}

async function autocompletarDatosCheckout() {
    const nombreInput = document.getElementById('checkout-nombre');
    const apellidoInput = document.getElementById('checkout-apellido');
    const emailInput = document.getElementById('checkout-email');
    const telefonoInput = document.getElementById('checkout-telefono');
    const direccionInput = document.getElementById('checkout-direccion');
    const cpInput = document.getElementById('checkout-cp');

    if (!nombreInput && !emailInput && !direccionInput) return;

    const aplicarCampos = ({ nombre, apellido, email, telefono, direccion, codigoPostal }) => {
        if (nombreInput && !nombreInput.value && nombre) nombreInput.value = nombre;
        if (apellidoInput && !apellidoInput.value && apellido) apellidoInput.value = apellido;
        if (emailInput && !emailInput.value && email) emailInput.value = email;
        if (telefonoInput && !telefonoInput.value && telefono) telefonoInput.value = telefono;
        if (direccionInput && !direccionInput.value && direccion) direccionInput.value = direccion;
        if (cpInput && !cpInput.value && codigoPostal) cpInput.value = codigoPostal;
    };

    // 1. Autocompletado instantáneo desde localStorage
    aplicarCampos({
        nombre: localStorage.getItem('neosuplex_nombre') || '',
        apellido: localStorage.getItem('neosuplex_apellido') || '',
        email: localStorage.getItem('neosuplex_email') || '',
        telefono: localStorage.getItem('neosuplex_telefono') || '',
        direccion: localStorage.getItem('neosuplex_direccion') || '',
        codigoPostal: localStorage.getItem('neosuplex_cp') || ''
    });

    // 2. Si el usuario inició sesión como cliente, traer sus datos guardados en Supabase
    const token = localStorage.getItem('neosuplex_token');
    const role = localStorage.getItem('neosuplex_role');
    if (!token || role !== 'cliente') return;

    try {
        const res = await fetch(`${API_BASE}/auth/perfil`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.ok) return;

        if (data.nombre) localStorage.setItem('neosuplex_nombre', data.nombre);
        if (data.apellido) localStorage.setItem('neosuplex_apellido', data.apellido);
        if (data.telefono) localStorage.setItem('neosuplex_telefono', data.telefono);
        if (data.direccion) localStorage.setItem('neosuplex_direccion', data.direccion);
        if (data.codigoPostal) localStorage.setItem('neosuplex_cp', data.codigoPostal);

        aplicarCampos(data);
    } catch {}
}

async function guardarDatosEnvioUsuario({ nombre, apellido, email, telefono, direccion, codigoPostal }) {
    if (nombre) localStorage.setItem('neosuplex_nombre', nombre);
    if (apellido) localStorage.setItem('neosuplex_apellido', apellido);
    if (telefono) localStorage.setItem('neosuplex_telefono', telefono);
    if (direccion) localStorage.setItem('neosuplex_direccion', direccion);
    if (codigoPostal) localStorage.setItem('neosuplex_cp', codigoPostal);

    const token = localStorage.getItem('neosuplex_token');
    const role = localStorage.getItem('neosuplex_role');
    if (!token || role !== 'cliente') return;

    try {
        await fetch(`${API_BASE}/auth/perfil`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ nombre, apellido, email, telefono, direccion, codigoPostal })
        });
    } catch {}
}

function cerrarSesionUsuario() {
    localStorage.removeItem('neosuplex_token');
    localStorage.removeItem('neosuplex_role');
    localStorage.removeItem('neosuplex_email');
    localStorage.removeItem('neosuplex_nombre');
    localStorage.removeItem('neosuplex_apellido');
    localStorage.removeItem('neosuplex_telefono');
    localStorage.removeItem('neosuplex_direccion');
    localStorage.removeItem('neosuplex_cp');
    localStorage.removeItem('neosuplex_avatar');
    localStorage.removeItem('esProveedor');

    Object.keys(localStorage).forEach(k => {
        if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
            localStorage.removeItem(k);
        }
    });

    window.location.href = 'index.html';
}

function mostrarAlertaAuth(mensaje, tipo = 'error') {
    const box = document.getElementById('auth-alert');
    if (!box) return;
    if (!mensaje) {
        box.style.display = 'none';
        return;
    }
    box.className = `auth-alert ${tipo}`;
    box.innerText = mensaje;
    box.style.display = 'block';
}

function cambiarModoAuth(modo) {
    mostrarAlertaAuth('');
    const isRegister = modo === 'register';
    document.getElementById('tab-login')?.classList.toggle('active', !isRegister);
    document.getElementById('tab-register')?.classList.toggle('active', isRegister);
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const title = document.getElementById('auth-title');
    if (loginForm) loginForm.style.display = isRegister ? 'none' : 'block';
    if (registerForm) registerForm.style.display = isRegister ? 'block' : 'none';
    if (title) title.innerText = isRegister ? 'Crea tu cuenta' : 'Bienvenido a Neosuplex';
}

async function obtenerSupabaseClient() {
    if (supabaseAuthClient) return supabaseAuthClient;
    if (!window.supabase?.createClient) {
        throw new Error('No se pudo cargar el SDK de Supabase Auth.');
    }
    const res = await fetch(`${API_BASE}/auth/config`);
    const cfg = await res.json();
    if (!res.ok || !cfg.configured) {
        throw new Error(cfg.error || 'Falta configurar SUPABASE_PUBLISHABLE_KEY en el servidor.');
    }
    supabaseAuthClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey);
    return supabaseAuthClient;
}

function guardarSesionCliente(session) {
    const user = session.user || {};
    const meta = user.user_metadata || {};
    const fullName = meta.full_name || meta.name || '';
    const nombre = meta.nombre || meta.given_name || fullName.split(' ')[0] || '';
    const apellido = meta.apellido || meta.family_name || fullName.split(' ').slice(1).join(' ') || '';

    localStorage.setItem('neosuplex_token', session.access_token);
    localStorage.setItem('neosuplex_role', 'cliente');
    localStorage.setItem('neosuplex_email', user.email || '');
    localStorage.setItem('neosuplex_nombre', nombre);
    localStorage.setItem('neosuplex_apellido', apellido);
    if (meta.telefono) localStorage.setItem('neosuplex_telefono', meta.telefono);
    if (meta.direccion) localStorage.setItem('neosuplex_direccion', meta.direccion);
    if (meta.codigo_postal) localStorage.setItem('neosuplex_cp', meta.codigo_postal);
    localStorage.setItem('neosuplex_avatar', meta.avatar_url || meta.picture || '');
    localStorage.removeItem('esProveedor');
}

function traducirErrorAuth(msg) {
    const m = String(msg || '').toLowerCase();
    if (m.includes('invalid login credentials')) return 'Correo electrónico o contraseña incorrectos.';
    if (m.includes('email not confirmed')) return 'Debes confirmar tu correo electrónico antes de iniciar sesión. Revisa tu bandeja de entrada.';
    if (m.includes('user already registered')) return 'Ya existe una cuenta registrada con ese correo. Inicia sesión en la pestaña "Iniciar Sesión".';
    if (m.includes('password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
    if (m.includes('provider is not enabled')) return 'El inicio de sesión con Google todavía no está activado en Supabase (Authentication → Providers → Google).';
    return msg || 'Ocurrió un error al autenticar.';
}

async function continuarConGoogle() {
    const btn = document.getElementById('btn-google');
    mostrarAlertaAuth('');
    if (btn) btn.disabled = true;

    try {
        const sb = await obtenerSupabaseClient();
        const redirectTo = `${window.location.origin}/login.html`;
        const { error } = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo }
        });
        if (error) throw error;
    } catch (err) {
        mostrarAlertaAuth(traducirErrorAuth(err.message), 'error');
        if (btn) btn.disabled = false;
    }
}

async function manejarCallbackOAuth() {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthError = params.get('error_description') || hashParams.get('error_description');
    if (oauthError) {
        mostrarAlertaAuth(traducirErrorAuth(oauthError), 'error');
        return;
    }

    const vinoDeCallback = params.has('code') || hashParams.has('access_token') || params.get('type') === 'signup';
    if (!vinoDeCallback) return;

    try {
        mostrarAlertaAuth('Completando inicio de sesión...', 'success');
        const sb = await obtenerSupabaseClient();
        const { data, error } = await sb.auth.getSession();
        if (error) throw error;
        if (data?.session) {
            guardarSesionCliente(data.session);
            window.location.href = 'index.html';
        }
    } catch (err) {
        mostrarAlertaAuth(traducirErrorAuth(err.message), 'error');
    }
}

function inicializarLoginForm() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    if (!loginForm && !registerForm) return;

    manejarCallbackOAuth();

    loginForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const email = document.getElementById('email-login').value.trim();
        const password = document.getElementById('pass-login').value;
        const btn = document.getElementById('btn-login');

        mostrarAlertaAuth('');
        btn.disabled = true;
        btn.innerText = 'Verificando...';

        try {
            // 1. Verificar primero si es la cuenta de Proveedor/Admin
            const adminRes = await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const adminData = await adminRes.json();

            if (adminRes.ok && adminData.role === 'proveedor') {
                localStorage.setItem('neosuplex_token', adminData.token);
                localStorage.setItem('neosuplex_role', 'proveedor');
                localStorage.setItem('neosuplex_email', adminData.email);
                localStorage.setItem('esProveedor', 'true');
                window.location.href = 'proveedor.html';
                return;
            }

            if (!adminData.useSupabaseAuth) {
                throw new Error(adminData.error || 'Credenciales incorrectas.');
            }

            // 2. Autenticar cliente real en Supabase Auth
            const sb = await obtenerSupabaseClient();
            const { data, error } = await sb.auth.signInWithPassword({ email, password });
            if (error) throw error;

            guardarSesionCliente(data.session);
            window.location.href = 'index.html';
        } catch (err) {
            mostrarAlertaAuth(traducirErrorAuth(err.message), 'error');
            btn.disabled = false;
            btn.innerText = 'Iniciar Sesión';
        }
    });

    registerForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const nombre = document.getElementById('reg-nombre').value.trim();
        const apellido = document.getElementById('reg-apellido').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const telefono = document.getElementById('reg-telefono')?.value.trim() || '';
        const password = document.getElementById('reg-pass').value;
        const confirmPass = document.getElementById('reg-pass-confirm').value;
        const btn = document.getElementById('btn-register');

        mostrarAlertaAuth('');

        if (password !== confirmPass) {
            mostrarAlertaAuth('Las contraseñas no coinciden.', 'error');
            return;
        }

        btn.disabled = true;
        btn.innerText = 'Creando cuenta...';

        try {
            const sb = await obtenerSupabaseClient();
            const { data, error } = await sb.auth.signUp({
                email,
                password,
                options: {
                    data: { nombre, apellido, telefono },
                    emailRedirectTo: `${window.location.origin}/login.html`
                }
            });
            if (error) throw error;

            if (data?.session) {
                guardarSesionCliente(data.session);
                window.location.href = 'index.html';
                return;
            }

            mostrarAlertaAuth(
                '¡Cuenta creada con éxito! Revisa tu correo electrónico para confirmar tu cuenta y luego inicia sesión.',
                'success'
            );
            registerForm.reset();
        } catch (err) {
            mostrarAlertaAuth(traducirErrorAuth(err.message), 'error');
        } finally {
            btn.disabled = false;
            btn.innerText = 'Crear Cuenta';
        }
    });
}
