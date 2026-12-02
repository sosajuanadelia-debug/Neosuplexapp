# NeoSuplex Web (Vercel + Supabase)

Tienda online de suplementos deportivos lista para desplegar en **Vercel** usando **Supabase (PostgreSQL)** como base de datos y **Git/GitHub** para control de versiones.

## Estructura del Proyecto

- `frontend/` — Tienda pública (`index.html`, `productos.html`, `carrito.html`, `producto-detalle.html`, `login.html`) y panel de proveedor (`proveedor.html`, `admin.js`).
- `api/` — Vercel Serverless Functions en Node.js:
  - `GET /api/health` — Estado de la API y conexión con Supabase.
  - `GET /api/productos`, `POST /api/productos` (admin)
  - `GET /api/productos/:id`, `PUT /api/productos/:id` (admin), `DELETE /api/productos/:id` (admin)
  - `POST /api/pedidos` (checkout directo), `GET /api/pedidos` (admin), `PATCH /api/pedidos/:id` (admin)
  - `POST /api/mercadopago/preferencia` — Registra el pedido en Supabase y genera el link de pago de **Mercado Pago (Cuenta de Prueba)**.
  - `POST /api/mercadopago/webhook` y `GET /api/mercadopago/verificar` — Actualizan el estado del pedido automáticamente al confirmarse el pago.
  - `POST /api/auth/login`, `GET /api/auth/verify`
- `lib/` — Cliente de Supabase, autenticación HMAC/JWT y utilidades HTTP.
- `supabase/schema.sql` — Esquema completo de tablas (`productos`, `pedidos`, `pedido_items`), RLS y productos iniciales.
- `backend/` — Backend original en Java Spring Boot conservado en Git como referencia.
- `dev-server.js` — Servidor local para probar frontend + `/api/*` en un solo comando (`npm run dev`).

---

## 1. Configurar Base de Datos en Supabase

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor → New Query**.
3. Copia y pega el contenido completo de `supabase/schema.sql` y haz clic en **Run**.
   - Esto crea las tablas `productos`, `pedidos` y `pedido_items`, activa RLS y carga 12 productos iniciales con las imágenes de `frontend/imagenes/`.
4. Ve a **Project Settings → API** y copia:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret** (`SUPABASE_SERVICE_ROLE_KEY`)

---

## 2. Configurar Variables de Entorno (`.env`)

> **Seguridad:** Por seguridad, `.env` está en `.gitignore` para que tus contraseñas y claves de Supabase **no se filtren en GitHub**. En Git se sube únicamente `.env.example` como plantilla.

1. Abre el archivo `.env` local (o copia `.env.example` a `.env`) y completa tus valores reales:

```env
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
ADMIN_EMAIL=proveedor@neosuplex.com
ADMIN_PASSWORD=tu-clave-segura
ADMIN_JWT_SECRET=una-clave-secreta-larga-de-al-menos-32-caracteres
PORT=3000
```

2. Prueba todo localmente:

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` (y revisa `http://localhost:3000/api/health` para confirmar la conexión a Supabase).

---

## 3. Subir el Código a GitHub

1. Crea un repositorio nuevo en GitHub (vacío, sin README).
2. Conecta tu repositorio local y sube el código:

```bash
git remote add origin https://github.com/TU-USUARIO/neosuplex-web.git
git push -u origin main
```

---

## 4. Desplegar en Vercel

1. Entra a [vercel.com](https://vercel.com) → **Add New → Project** e importa tu repositorio de GitHub.
2. Vercel detectará `vercel.json` automáticamente (sirve `frontend/` como estático y `api/` como Serverless Functions).
3. En **Settings → Environment Variables**, agrega estas variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `ADMIN_JWT_SECRET`
   - `MERCADOPAGO_ACCESS_TOKEN` (tu **Access Token de Prueba** que empieza con `TEST-...` desde Mercado Pago Developers → Credenciales de prueba)
   - `MERCADOPAGO_SANDBOX` = `true`
   - *(Opcional)* `MERCADOPAGO_TEST_LINK` si prefieres redirigir a un link de pago de prueba fijo en lugar de generar preferencias dinámicas.
4. Haz clic en **Deploy** (o **Redeploy** tras agregar las variables).
5. Verifica que `https://tu-app.vercel.app/api/health` devuelva `"ok": true`.
