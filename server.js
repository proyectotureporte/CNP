// Servidor HTTP custom: Next.js (front + API) + hub WebSocket nativo en /ws.
// Reemplaza `next start`. Las route handlers y el hub corren en el MISMO proceso,
// así que triggerEvent() (src/lib/realtime/server.ts) emite a estas conexiones
// vía globalThis.__cnpRealtimeHub.
//
//   Producción:  NODE_ENV=production node server.js   (tras `next build`)
//   Desarrollo:  node server.js

const { createServer } = require('node:http');
const { parse } = require('node:url');
const crypto = require('node:crypto');
const fs = require('node:fs');
const next = require('next');
const { WebSocketServer } = require('ws');
const { Client } = require('pg');
const { escucharCambios } = require('./realtime-documentos');

// ── Cargar .env.local si las vars no vienen del entorno (PM2/systemd) ──
if (fs.existsSync('.env.local')) {
  const envContent = fs.readFileSync('.env.local', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || '0.0.0.0';
const JWT_SECRET = process.env.JWT_SECRET || '';

const app = next({ dev });
const handle = app.getRequestHandler();

// Headers de seguridad (aplicados aquí porque next.config `headers()` no corre
// con servidor custom). CSP ajustada: Google Maps (frame),
// WebSocket mismo origen (connect), GTM/GA4 (script/img/connect/frame — si se
// agregan tags de otros proveedores al contenedor GTM, hay que permitir aquí
// sus dominios). next/font se auto-hostea.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://*.googletagmanager.com https://restaurar.co",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://restaurar.co https://*.googletagmanager.com https://*.google-analytics.com",
  "font-src 'self' data:",
  "connect-src 'self' ws: wss: https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://api.restaurar.co",
  "frame-src 'self' https://maps.google.com https://www.google.com https://*.googletagmanager.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const SECURITY_HEADERS = {
  'X-DNS-Prefetch-Control': 'on',
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': CSP,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
};

// ── Utilidades de auth (HS256, compatible con jose/signToken) ──
function getCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function verifyJwt(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [h, p, sig] = parts;
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf-8'));
    if (payload.exp && Math.floor(Date.now() / 1000) >= payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/** El mismo cambio, con el nombre de evento que ya escuchan las pantallas existentes. */
function eventosHabituales(c) {
  switch (c.t) {
    case 'case_document':
    case 'document_request':
    case 'case_investigation':
      return [[c.op === 'DELETE' ? 'document:deleted' : 'document:created', { id: c.id, caseId: c.caso }]];
    case 'cases':
      return [['case:updated', { id: c.id }]];
    case 'deliverable':
    case 'deliverable_attachment':
      return [[c.op === 'UPDATE' ? 'deliverable:reviewed' : 'deliverable:created', { caseId: c.caso }]];
    case 'work_plan_activity':
      return [[c.op === 'DELETE' ? 'activity:deleted' : 'activity:updated', { id: c.id, caseId: c.caso }]];
    case 'quote':
      return [['quote:updated', { id: c.id, caseId: c.caso }]];
    case 'payment':
      return [['payment:updated', { id: c.id, caseId: c.caso }]];
    case 'commission':
      return [['commission:updated', { id: c.id }]];
    case 'expert':
      return [['expert:updated', { id: c.id }]];
    case 'expert_certification_file':
      return [['expert:updated', { id: c.experto }]];
    case 'registro_peritus':
      return [['client:updated', { id: c.cliente }]];
    case 'whatsapp_lead_document':
      return [['whatsapp:lead', { id: c.lead }]];
    default:
      return [];
  }
}

/** Caso al que da acceso la cookie del enlace de carga, si sigue vigente (misma regla que documentUploadLink.getValidLink). */
async function casoDelEnlace(credencial) {
  const punto = (credencial || '').indexOf('.');
  const id = (credencial || '').slice(0, punto);
  const secreto = (credencial || '').slice(punto + 1);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[A-Za-z0-9_-]{40,60}$/.test(secreto)) return null;
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await db.connect();
    const r = await db.query(
      `SELECT l.case_id FROM client_document_upload_link l JOIN cases c ON c.id = l.case_id AND c.client_id = l.client_id
        WHERE l.id = $1 AND l.token_hash = $2 AND l.revoked_at IS NULL AND l.expires_at > now()`,
      [id, crypto.createHash('sha256').update(secreto, 'utf8').digest('hex')],
    );
    return r.rows[0]?.case_id ?? null;
  } catch {
    return null;
  } finally {
    await db.end().catch(() => {});
  }
}

app.prepare().then(() => {
  // getUpgradeHandler() requiere que prepare() ya haya corrido.
  const upgradeHandler = app.getUpgradeHandler();

  const server = createServer((req, res) => {
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      res.setHeader(key, value);
    }
    // El enlace de invitación contiene un secreto de un solo caso. La ruta de
    // acceso responde con redirect hacia la página limpia y nunca debe quedar
    // como referrer de esa página ni de GTM/GA.
    const requestPathname = parse(req.url || '').pathname || '';
    if (requestPathname.startsWith('/cargar-documentos')) {
      res.setHeader('Referrer-Policy', 'no-referrer');
    }
    handle(req, res, parse(req.url, true));
  });

  // Hub compartido con las route handlers vía globalThis.
  if (!globalThis.__cnpRealtimeHub) globalThis.__cnpRealtimeHub = { clients: new Set() };
  const hub = globalThis.__cnpRealtimeHub;

  // Clientes que suben documentos con un enlace (sin usuario): solo reciben los avisos de su caso.
  const enlaces = new Set();

  // Documentos en tiempo real: la base avisa de cada cambio, lo haga CNP, Peritus u otro proceso.
  const enviar = (ws, event, data) => {
    try {
      if (ws.readyState === 1) ws.send(JSON.stringify({ channel: 'crm', event, data: { ...data, _ts: Date.now() } }));
    } catch {}
  };
  escucharCambios({
    connectionString: process.env.DATABASE_URL,
    canal: 'cnp_documentos',
    alCambiar: (c) => {
      const data = { tabla: c.t, id: c.id, caseId: c.caso, expertId: c.experto, clientId: c.cliente };
      for (const ws of hub.clients) {
        enviar(ws, 'documentos', data);
        for (const [event, extra] of eventosHabituales(c)) enviar(ws, event, extra);
      }
      if (c.caso) for (const ws of enlaces) if (ws.casoId === c.caso) enviar(ws, 'documentos', { tabla: c.t, caseId: c.caso });
    },
  });

  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws, payload) => {
    ws.isAlive = true;
    ws.userRole = payload && payload.role;
    const grupo = payload && payload.casoId ? enlaces : hub.clients;
    if (payload && payload.casoId) ws.casoId = payload.casoId;
    grupo.add(ws);
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('close', () => grupo.delete(ws));
    ws.on('error', () => grupo.delete(ws));
    try {
      ws.send(JSON.stringify({ channel: 'system', event: 'connected', data: {} }));
    } catch {}
  });

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = parse(req.url || '');

    if (pathname === '/ws') {
      const cookieHeader = req.headers.cookie || '';
      const token = getCookie(cookieHeader, 'crm-token') || getCookie(cookieHeader, 'admin-token');
      const payload = token ? verifyJwt(token) : null;

      if (!payload) {
        const rechazar = () => {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
        };
        const credencial = getCookie(cookieHeader, 'cnp-document-upload');
        if (!credencial) return rechazar();
        socket.on('error', () => {});
        casoDelEnlace(credencial).then((casoId) => {
          if (!casoId || socket.destroyed) return rechazar();
          wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, { casoId }));
        });
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, payload);
      });
      return;
    }

    // Resto de upgrades (HMR de Next en dev, etc.)
    upgradeHandler(req, socket, head);
  });

  // Heartbeat: descarta conexiones muertas (proxies/idle).
  const heartbeat = setInterval(() => {
    for (const ws of [...hub.clients, ...enlaces]) {
      if (ws.isAlive === false) {
        try { ws.terminate(); } catch {}
        hub.clients.delete(ws);
        enlaces.delete(ws);
        continue;
      }
      ws.isAlive = false;
      try { ws.ping(); } catch {}
    }
  }, 30_000);
  wss.on('close', () => clearInterval(heartbeat));

  server.listen(port, hostname, () => {
    console.log(`> Listo en http://${hostname}:${port} — WebSocket en /ws (dev=${dev})`);
  });
});
