# Flujo n8n — SuplexFit (Chatbot IA + Pedidos en Supabase + Correo Automático)

Archivo importable: `suplexfit-workflow.json`

## Cómo importar en n8n

1. Abre tu instancia de n8n (Cloud o Self-Hosted).
2. Crea un flujo nuevo (**Workflows → Add Workflow**).
3. Abre el menú superior derecho (`•••`) → **Import from File...** y selecciona `n8n/suplexfit-workflow.json`.

## Variables de entorno requeridas en n8n

Configúralas en tu servidor n8n (`.env` / Docker / n8n Cloud Variables) sin hardcodear secretos dentro del JSON:

| Variable | Ejemplo | Uso |
| :--- | :--- | :--- |
| `SUPABASE_URL` | `https://tu-proyecto.supabase.co` | Base URL REST de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGci...` | Acceso servidor a `productos`, `pedidos` y `pedido_items` |
| `N8N_WEBHOOK_BASE_URL` | `https://tu-n8n.com` | Permite que el chatbot dispare el webhook de pedidos |
| `SMTP_FROM_EMAIL` | `ventas@suplexfit.com` | Remitente de los correos de confirmación |
| `VENTAS_EMAIL` | `tu-correo@suplexfit.com` | Copia oculta (BCC) de aviso interno de nuevos pedidos |

> **Nota sobre nombres de columnas en Supabase:** En tu captura el navegador tradujo los nombres visualmente al español (`correo_cliente`, `dirección`, `código postal`, `creado_en`), pero en PostgreSQL (`supabase/schema.sql`) los nombres reales son `cliente_email`, `direccion`, `codigo_postal`, `created_at`, `descripcion`, `categoria` y `updated_at`. El flujo usa esos nombres reales y además acepta `correo_cliente` / `email` / `cliente_email` en el webhook entrante.

## Credenciales a conectar tras importar

1. **OpenAI Chat Model** → selecciona o crea tu credencial **OpenAI API** (o reemplaza este sub-nodo por **Google Gemini Chat Model** / **Groq** si prefieres otro LLM).
2. **Enviar Correo de Confirmación** → selecciona tu credencial **SMTP** (o cámbialo por el nodo oficial de **Gmail**).

## Pruebas rápidas (POST)

### 1. Probar Chatbot (`POST /webhook/suplexfit-chat`)

```json
{
  "sessionId": "cliente-123",
  "message": "¿Qué proteínas tienen disponibles y a qué precio?"
}
```

### 2. Probar Registro de Pedido (`POST /webhook/suplexfit-pedido`)

```json
{
  "cliente_nombre": "Juan",
  "cliente_apellido": "Pérez",
  "cliente_email": "juan@ejemplo.com",
  "direccion": "Av. San Martín 1234",
  "codigo_postal": "5500",
  "tipo_cliente": "cliente",
  "items": [
    { "producto_id": 1, "cantidad": 2 },
    { "producto_id": 2, "cantidad": 1 }
  ]
}
```
