# Estado del Proyecto — NeoSuplex

Guía rápida de la estructura ordenada del frontend y el estado actual de cada módulo (qué ya está resuelto y qué falta implementar o configurar).

---

## 1. Nueva Estructura de Archivos (`frontend/`)

```text
frontend/
├── index.html                  # Inicio (Hero, características, destacados, CTA, NeoBot)
├── productos.html              # Catálogo completo con buscador, filtros y paginación
├── producto-detalle.html       # Detalle de producto (/producto?id=...) y relacionados
├── carrito.html                # Carrito y checkout en 3 pasos con Mercado Pago
├── login.html                  # Inicio de sesión (cliente y proveedor)
├── proveedor.html              # Panel de administración (CRUD productos y pedidos)
├── Dockerfile                  # Contenedor Nginx para frontend estático
├── imagenes/                   # Imágenes de productos, logo y banner
├── css/
│   ├── main.css                # Estilos globales, header, cards, modal, chat y footer
│   ├── index.css               # Estilos exclusivos de index.html
│   ├── productos.css           # Estilos del catálogo, filtros y paginación
│   ├── producto-detalle.css    # Estilos de la ficha de producto
│   ├── carrito.css             # Estilos del carrito, pasos de checkout y Mercado Pago
│   ├── auth.css                # Estilos del formulario de login
│   └── admin.css               # Estilos del panel de proveedor
└── js/
    ├── api.js                  # URL base (/api), escapeHtml, formateo y llamadas a /productos
    ├── auth.js                 # Sesión en header, logout y submit de login
    ├── cart.js                 # Estado del carrito (localStorage), pasos y pago Mercado Pago
    ├── main.js                 # Render de tarjetas, modal rápido, destacados e inicio global
    ├── productos.js            # Búsqueda, filtros por categoría, orden y paginación
    ├── producto-detalle.js     # Carga de ficha por ID y productos relacionados
    ├── chat.js                 # Widget NeoBot conectado a /api/chat + respuestas de respaldo
    └── admin.js                # Panel de proveedor (CRUD productos y gestión de pedidos)
```

---

## 2. Estado por Módulo: Qué está listo y qué falta

### Frontend (`frontend/`)
- [x] **Estructura modular HTML / CSS / JS**: Separado por páginas y responsabilidades (`css/` y `js/`).
- [x] **Inicio (`index.html`)**: Hero, beneficios, 4 productos destacados desde API, modal y widget NeoBot.
- [x] **Catálogo (`productos.html`)**: Buscador por nombre, filtro por categoría (y `?categoria=...`), ordenamiento por precio/destacados y paginación (8 por página).
- [x] **Detalle de producto (`producto-detalle.html`)**: Lectura por `?id=...` (con rewrite `/producto` en Vercel y `dev-server.js`), stock en tiempo real y productos relacionados.
- [x] **Carrito y Checkout (`carrito.html`)**: Alta/baja/cantidad en `localStorage`, formulario de envío en 3 pasos, generación de preferencia de Mercado Pago y pantalla de retorno (`aprobado`, `pendiente`, `fallido`).
- [x] **Login (`login.html`)**: Autenticación contra `/api/auth/login` con redirección por rol (`proveedor` / `cliente`).
- [x] **Panel de Proveedor (`proveedor.html`)**: Verificación de token (`/api/auth/verify`), alta/edición/baja de productos, flag `destacado` y cambio de estado de pedidos.
- [ ] **Páginas informativas y legales del footer**: Los enlaces de `index.html` (*Sobre Nosotros*, *Envíos*, *Devoluciones*, *Contacto*, *Términos y Condiciones*, *Política de Privacidad*, *Política de Cookies*) apuntan a `#`.
- [ ] **Registro y cuenta de cliente real**: Hoy `login.html` solo tiene inicio de sesión; falta registro de clientes con contraseña en base de datos, historial de pedidos del cliente y vista de comprobante/factura (`factura.html` si se desea).
- [ ] **Menú móvil (hamburguesa)**: En pantallas menores a `768px` se ocultan `.nav-links` en `css/main.css` y falta un botón hamburguesa para navegar entre Inicio y Productos desde celular.
- [ ] **Sugerencias de búsqueda / ofertas**: Existe `#caja-sugerencias` en `productos.html` y estilos `.sugerencias-box` en `css/productos.css`, pero aún no se renderizan sugerencias desplegables ni existe página de ofertas/cupones.

### API y Lógica de Servidor (`api/` y `lib/`)
- [x] **Salud del sistema**: `GET /api/health` verifica Supabase, Mercado Pago, n8n y correo.
- [x] **Productos**: `GET/POST /api/productos` y `GET/PUT/DELETE /api/productos/:id`.
- [x] **Pedidos**: `POST/GET /api/pedidos` y `PATCH /api/pedidos/:id`.
- [x] **Autenticación admin**: `POST /api/auth/login` y `GET /api/auth/verify` con token HMAC en `lib/auth.js`.
- [x] **Mercado Pago**: `POST /api/mercadopago/preferencia`, `POST /api/mercadopago/webhook`, `GET /api/mercadopago/verificar`.
- [x] **Chatbot NeoBot**: `POST /api/chat` conectado a webhook de n8n.
- [ ] **Autenticación de clientes en Supabase**: En `api/auth/login.js`, cualquier email distinto de `ADMIN_EMAIL` recibe un token de `cliente` sin validar contraseña contra una tabla de usuarios.

### Base de Datos, Automatización y Despliegue
- [x] **Esquema SQL (`supabase/schema.sql`)**: Tablas `productos`, `pedidos`, `pedido_items`, RLS y datos iniciales.
- [x] **Workflow n8n (`n8n/suplexfit-workflow.json`)**: Definición de flujo lista para importar.
- [ ] **Variables de entorno (`.env` / Vercel)**: Requiere completar credenciales reales de Supabase, `ADMIN_JWT_SECRET`, `MERCADOPAGO_ACCESS_TOKEN` y `N8N_CHAT_WEBHOOK_URL` según `.env.example`.
- [ ] **Descarte o limpieza de `backend/` (Java Spring Boot)**: Actualmente se conserva como referencia histórica junto con `docker-compose.yml`; definir si se elimina del repo o se mantiene archivado.
