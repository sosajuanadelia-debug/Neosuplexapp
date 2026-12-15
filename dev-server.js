import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import healthHandler from './api/health.js';
import authConfigHandler from './api/auth/config.js';
import loginHandler from './api/auth/login.js';
import verifyHandler from './api/auth/verify.js';
import productosIndexHandler from './api/productos/index.js';
import productosIdHandler from './api/productos/[id].js';
import pedidosIndexHandler from './api/pedidos/index.js';
import pedidosIdHandler from './api/pedidos/[id].js';
import mpPreferenciaHandler from './api/mercadopago/preferencia.js';
import mpWebhookHandler from './api/mercadopago/webhook.js';
import mpVerificarHandler from './api/mercadopago/verificar.js';
import criptoCotizacionHandler from './api/cripto/cotizacion.js';
import criptoCrearPedidoHandler from './api/cripto/crear-pedido.js';
import chatHandler from './api/chat.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.join(__dirname, 'frontend');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

function enhanceResponse(res) {
    res.status = (code) => {
        res.statusCode = code;
        return res;
    };
    res.json = (data) => {
        if (!res.headersSent) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        res.end(JSON.stringify(data));
        return res;
    };
    return res;
}

async function routeApi(req, res, pathname, searchParams) {
    req.query = Object.fromEntries(searchParams.entries());

    if (pathname === '/api/health') return healthHandler(req, res);
    if (pathname === '/api/auth/config') return authConfigHandler(req, res);
    if (pathname === '/api/auth/login') return loginHandler(req, res);
    if (pathname === '/api/auth/verify') return verifyHandler(req, res);
    if (pathname === '/api/productos' || pathname === '/api/productos/') {
        return productosIndexHandler(req, res);
    }

    const prodMatch = pathname.match(/^\/api\/productos\/([^/]+)$/);
    if (prodMatch) {
        req.query.id = decodeURIComponent(prodMatch[1]);
        return productosIdHandler(req, res);
    }

    if (pathname === '/api/pedidos' || pathname === '/api/pedidos/') {
        return pedidosIndexHandler(req, res);
    }

    const pedidoMatch = pathname.match(/^\/api\/pedidos\/([^/]+)$/);
    if (pedidoMatch) {
        req.query.id = decodeURIComponent(pedidoMatch[1]);
        return pedidosIdHandler(req, res);
    }

    if (pathname === '/api/mercadopago/preferencia') {
        return mpPreferenciaHandler(req, res);
    }
    if (pathname === '/api/mercadopago/webhook') {
        return mpWebhookHandler(req, res);
    }
    if (pathname === '/api/mercadopago/verificar') {
        return mpVerificarHandler(req, res);
    }
    if (pathname === '/api/cripto/cotizacion') {
        return criptoCotizacionHandler(req, res);
    }
    if (pathname === '/api/cripto/crear-pedido') {
        return criptoCrearPedidoHandler(req, res);
    }
    if (pathname === '/api/chat') {
        return chatHandler(req, res);
    }

    res.status(404).json({ error: 'Ruta API no encontrada.' });
}

async function serveStatic(req, res, pathname) {
    let relativePath = pathname === '/' ? '/index.html' : pathname;
    if (relativePath === '/producto' || relativePath === '/producto/') {
        relativePath = '/producto-detalle.html';
    }
    const normalized = path.normalize(decodeURIComponent(relativePath)).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(FRONTEND_DIR, normalized);

    if (!filePath.startsWith(FRONTEND_DIR)) {
        res.statusCode = 403;
        return res.end('Forbidden');
    }

    try {
        const content = await fs.readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        res.statusCode = 200;
        res.end(content);
    } catch {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Archivo no encontrado');
    }
}

const server = http.createServer(async (req, res) => {
    enhanceResponse(res);
    try {
        const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
        if (url.pathname.startsWith('/api/')) {
            await routeApi(req, res, url.pathname, url.searchParams);
        } else {
            await serveStatic(req, res, url.pathname);
        }
    } catch (err) {
        console.error('[Dev Server Error]', err);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Error interno en el servidor local.' });
        }
    }
});

server.listen(PORT, () => {
    console.log(`NeoSuplex corriendo localmente en http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
});
