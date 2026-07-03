require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcodeTerminal = require('qrcode-terminal');
const qrImage = require('qrcode');
const express = require('express');
const { onMessage, getHandlerStatus } = require('./src/handlers');
const { getGrupos, refreshGrupos, checkVersion, getConfigStatus, validateRuntimeConfig } = require('./src/config');
const { getPendingStatus } = require('./src/pending-state');

try {
  validateRuntimeConfig();
} catch (error) {
  console.error(`[bot] configuracion invalida: ${error.message}`);
  process.exit(1);
}

const authOptions = {
  clientId: process.env.BOT_CLIENT_ID || 'bot'
};

if (process.env.BOT_AUTH_PATH) {
  authOptions.dataPath = process.env.BOT_AUTH_PATH;
}

const AUTH_DIR = path.resolve(authOptions.dataPath || path.join(process.cwd(), '.wwebjs_auth'));
const CACHE_DIR = path.resolve(process.cwd(), '.wwebjs_cache');
const RESTART_DELAY_MS = 1500;

let client = null;
let clientState = 'stopped';
let conectado = false;
let lastQrAt = null;
let latestQr = null;
let latestQrImageDataUrl = null;
let accountInfo = null;
let versionPollTimer = null;
let lifecyclePromise = null;
let lastClientError = null;
let lastDisconnectReason = null;
let lastSessionCleanupAt = null;

const VERSION_POLL_MS = Number(process.env.VERSION_POLL_MS || 30 * 60_000);
const BOT_PORT = process.env.BOT_PORT || 3001;
const BOT_HOST = process.env.BOT_HOST || '127.0.0.1';

function startVersionPolling() {
  if (versionPollTimer || VERSION_POLL_MS <= 0) return;

  console.log(`[version] check cada ${VERSION_POLL_MS}ms`);
  versionPollTimer = setInterval(() => {
    checkVersion({ source: 'version' }).catch((err) => console.error('[version] error:', err));
  }, VERSION_POLL_MS);

  if (typeof versionPollTimer.unref === 'function') {
    versionPollTimer.unref();
  }
}

function clearQr() {
  latestQr = null;
  latestQrImageDataUrl = null;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSafeRuntimePath(targetPath) {
  const resolved = path.resolve(targetPath);
  const cwd = path.resolve(process.cwd());
  const parsed = path.parse(resolved);

  if (resolved === parsed.root) return false;

  return resolved === AUTH_DIR
    || resolved === CACHE_DIR
    || resolved.startsWith(`${cwd}${path.sep}.wwebjs_`);
}

async function removeRuntimeDir(targetPath, label) {
  if (!isSafeRuntimePath(targetPath)) {
    throw new Error(`Refusing to remove unsafe ${label} path: ${targetPath}`);
  }

  try {
    await fs.rm(targetPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
    console.log(`[bot] ${label} eliminado: ${targetPath}`);
  } catch (error) {
    console.warn(`[bot] no se pudo eliminar ${label}:`, error.message);
    throw error;
  }
}

async function clearWhatsAppSession() {
  await removeRuntimeDir(AUTH_DIR, 'auth');
  await removeRuntimeDir(CACHE_DIR, 'cache');
  lastSessionCleanupAt = new Date().toISOString();
}

function createWhatsAppClient() {
  const whatsappClient = new Client({
    authStrategy: new LocalAuth(authOptions),
    puppeteer: {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    }
  });

  whatsappClient.on('qr', (qr) => {
    if (whatsappClient !== client || conectado) return;

    clientState = 'qr';
    lastQrAt = new Date().toISOString();
    latestQr = qr;
    latestQrImageDataUrl = null;
    qrcodeTerminal.generate(qr, { small: true });

    qrImage.toDataURL(qr, { margin: 2, width: 280 })
      .then((dataUrl) => {
        if (whatsappClient === client && latestQr === qr) {
          latestQrImageDataUrl = dataUrl;
        }
      })
      .catch((error) => {
        if (whatsappClient === client) {
          lastClientError = `QR image error: ${error.message}`;
          console.error('[bot] error generando QR para panel:', error.message);
        }
      });
  });

  whatsappClient.on('ready', async () => {
    if (whatsappClient !== client) return;

    conectado = true;
    clientState = 'ready';
    lastClientError = null;
    lastDisconnectReason = null;
    clearQr();
    accountInfo = whatsappClient.info
      ? {
          wid: whatsappClient.info.wid?._serialized || null,
          pushname: whatsappClient.info.pushname || null,
          platform: whatsappClient.info.platform || null,
        }
      : null;
    console.log('[bot] conectado');

    try {
      // Unica carga automatica de configuracion: al arrancar/reconectar.
      // Despues de esto la config solo cambia via reinicio o refresh manual.
      await refreshGrupos({ source: 'ready' });
      await checkVersion({ source: 'ready' });
    } catch (error) {
      console.error('[bot] error cargando estado inicial:', error);
    }

    startVersionPolling();

    // Patch para evitar crash por chat.markedUnread undefined en whatsapp-web.js
    try {
      await whatsappClient.pupPage.evaluate(() => {
        if (window.WWebJS && typeof window.WWebJS.sendSeen === 'function') {
          const original = window.WWebJS.sendSeen;
          window.WWebJS.sendSeen = async function (...args) {
            try { return await original.apply(this, args); } catch { return false; }
          };
        }
      });
    } catch {
      // No critico si el patch falla
    }
  });

  whatsappClient.on('auth_failure', (message) => {
    if (whatsappClient !== client) return;

    conectado = false;
    accountInfo = null;
    clientState = 'auth_failure';
    lastClientError = message || 'Authentication failure';
    console.error('[bot] error de autenticacion');
  });

  whatsappClient.on('disconnected', (reason) => {
    if (whatsappClient !== client) return;

    conectado = false;
    accountInfo = null;
    clientState = 'disconnected';
    lastDisconnectReason = reason || null;
    console.log('[bot] desconectado:', reason);
  });

  whatsappClient.on('message', async (msg) => {
    if (whatsappClient !== client) return;
    if (!conectado) return;

    const contenido = msg.body?.trim().toLowerCase();
    if (contenido !== 'conteo' && contenido !== '.') return;

    try {
      await onMessage(whatsappClient, msg, conectado);
    } catch (error) {
      console.error('[bot] error procesando mensaje:', error);
      try {
        await msg.reply('Ocurrio un error al procesar el mensaje. Intenta de nuevo.');
      } catch {
        // Silencioso si no se puede responder
      }
    }
  });

  return whatsappClient;
}

async function startClientNow(reason = 'manual') {
  if (client && ['initializing', 'qr', 'ready'].includes(clientState)) {
    return;
  }

  const whatsappClient = createWhatsAppClient();
  client = whatsappClient;
  clientState = 'initializing';
  conectado = false;
  accountInfo = null;
  lastClientError = null;
  lastDisconnectReason = null;
  clearQr();

  console.log(`[bot] inicializando WhatsApp (${reason})...`);

  try {
    await whatsappClient.initialize();
  } catch (error) {
    if (client === whatsappClient) {
      if (clientState === 'initializing') {
        clientState = 'error';
      }
      lastClientError = error.message;
    }
    console.error('[bot] error inicializando WhatsApp:', error);
    throw error;
  }
}

function isTransientInitializeError(error) {
  const message = `${error?.message || ''} ${error?.cause?.message || ''}`.toLowerCase();

  return message.includes('frame was detached')
    || message.includes('lifecyclewatcher disposed')
    || message.includes('target closed')
    || message.includes('session closed');
}

async function startClientWithRetry(reason = 'manual') {
  try {
    await startClientNow(reason);
  } catch (error) {
    if (!isTransientInitializeError(error)) throw error;

    console.warn('[bot] reintentando inicializacion de WhatsApp despues de error transitorio');
    await destroyClientNow('retry');
    await delay(RESTART_DELAY_MS);
    await startClientNow(`${reason}-retry`);
  }
}

async function destroyClientNow(reason = 'manual') {
  const currentClient = client;

  if (!currentClient) {
    clientState = 'stopped';
    conectado = false;
    accountInfo = null;
    clearQr();
    return;
  }

  clientState = 'stopping';
  conectado = false;
  accountInfo = null;
  clearQr();
  console.log(`[bot] deteniendo WhatsApp (${reason})...`);

  try {
    await currentClient.destroy();
  } catch (error) {
    console.warn('[bot] error deteniendo WhatsApp:', error.message);
  }

  if (client === currentClient) {
    client = null;
    clientState = 'stopped';
  }

  await delay(RESTART_DELAY_MS);
}

function runLifecycle(task) {
  if (lifecyclePromise) return lifecyclePromise;

  lifecyclePromise = task()
    .catch((error) => {
      lastClientError = error.message;
      throw error;
    })
    .finally(() => {
      lifecyclePromise = null;
    });

  return lifecyclePromise;
}

function startClient(reason = 'manual') {
  return runLifecycle(() => startClientWithRetry(reason));
}

function restartClient(reason = 'manual') {
  return runLifecycle(async () => {
    await destroyClientNow(reason);
    await startClientWithRetry(reason);
  });
}

function logoutClient() {
  return runLifecycle(async () => {
    const currentClient = client;

    if (!currentClient) {
      clientState = 'clearing_session';
      conectado = false;
      accountInfo = null;
      clearQr();
      await clearWhatsAppSession();
      await startClientWithRetry('logout');
      return;
    }

    clientState = 'logging_out';
    conectado = false;
    accountInfo = null;
    clearQr();
    console.log('[bot] cerrando sesion de WhatsApp...');

    try {
      await currentClient.logout();
    } catch (error) {
      lastClientError = error.message;
      console.warn('[bot] error cerrando sesion de WhatsApp:', error.message);
    }

    try {
      await currentClient.destroy();
    } catch (error) {
      console.warn('[bot] error destruyendo cliente despues de logout:', error.message);
    }

    if (client === currentClient) {
      client = null;
      clientState = 'clearing_session';
    }

    await clearWhatsAppSession();
    await delay(RESTART_DELAY_MS);
    await startClientWithRetry('logout');
  });
}

process.on('unhandledRejection', (reason) => console.error('[bot] unhandledRejection:', reason));
process.on('uncaughtException', (error) => console.error('[bot] uncaughtException:', error));

// --- Servidor HTTP local (panel de control) ---
//
// Escucha solo en loopback por defecto (BOT_HOST=127.0.0.1). El bot no esta
// expuesto a internet por diseno: el dashboard no puede alcanzarlo, asi que
// no hay webhook entrante. La configuracion se recarga desde aqui, a mano.

const app = express();
app.use(express.json());

function getRuntimeStatus() {
  return {
    conectado,
    whatsapp: {
      state: clientState,
      lifecycleBusy: Boolean(lifecyclePromise),
      lastError: lastClientError,
      lastDisconnectReason,
      lastSessionCleanupAt,
    },
    accountInfo,
    lastQrAt,
    config: getConfigStatus(),
    handler: getHandlerStatus(),
    pending: getPendingStatus(),
  };
}

function getPublicStatus() {
  const config = getConfigStatus();
  const handler = getHandlerStatus();
  const pending = getPendingStatus();

  return {
    conectado,
    whatsapp: {
      state: clientState,
      lifecycleBusy: Boolean(lifecyclePromise),
      lastError: lastClientError,
      lastDisconnectReason,
      lastSessionCleanupAt,
    },
    account: accountInfo
      ? {
          pushname: accountInfo.pushname,
          platform: accountInfo.platform,
        }
      : null,
    lastQrAt,
    config: {
      cacheLoaded: config.cacheLoaded,
      cacheLoadedAt: config.cacheLoadedAt,
      lastFetchOk: config.lastFetchOk,
      lastFetchError: config.lastFetchError,
      lastFetchAt: config.lastFetchAt,
      apiUrl: config.apiUrl,
      authMode: config.authMode,
      botVersion: config.botVersion,
      versionStatus: config.versionStatus,
      versionCheckedAt: config.versionCheckedAt,
    },
    pending: {
      pendingConteos: pending.pendingConteos,
    },
    handler: {
      activeGroupLocks: handler.activeGroupLocks.length,
    },
  };
}

function getControlStatus() {
  return {
    ...getPublicStatus(),
    control: {
      active: Boolean(client),
      lifecycleBusy: Boolean(lifecyclePromise),
      qrAvailable: Boolean(latestQr),
      qrImageDataUrl: latestQrImageDataUrl,
      canLogin: !lifecyclePromise && !conectado && !['initializing', 'qr'].includes(clientState),
      canLogout: !lifecyclePromise && Boolean(client),
      canRestart: !lifecyclePromise,
    },
  };
}

function getHealthStatus() {
  const status = getPublicStatus();

  return {
    conectado: status.conectado,
    lastQrAt: status.lastQrAt,
    config: {
      cacheLoaded: status.config.cacheLoaded,
      cacheLoadedAt: status.config.cacheLoadedAt,
      lastFetchOk: status.config.lastFetchOk,
      lastFetchError: status.config.lastFetchError,
      lastFetchAt: status.config.lastFetchAt,
      botVersion: status.config.botVersion,
      versionStatus: status.config.versionStatus,
      versionCheckedAt: status.config.versionCheckedAt,
    },
    pending: status.pending,
    handler: status.handler,
  };
}
function requireAdminKey(req, res) {
  const expectedKey = process.env.BOT_ADMIN_KEY;

  if (!expectedKey) {
    res.status(403).json({ error: 'BOT_ADMIN_KEY no configurado' });
    return false;
  }

  if (req.headers['x-api-key'] !== expectedKey) {
    res.status(401).json({ error: 'API key invalida' });
    return false;
  }

  return true;
}

function isLoopbackRequest(req) {
  const address = req.socket?.remoteAddress || req.ip || '';

  return [
    '127.0.0.1',
    '::1',
    '::ffff:127.0.0.1',
  ].includes(address);
}

function requireLocalControl(req, res) {
  if (isLoopbackRequest(req)) return true;

  const expectedKey = process.env.BOT_ADMIN_KEY;
  if (expectedKey && req.headers['x-api-key'] === expectedKey) return true;

  res.status(403).json({ error: 'Control local no disponible' });
  return false;
}

function sendControlError(res, error) {
  console.error('[control] error:', error);
  res.status(500).json({ error: error.message || 'Control action failed' });
}

app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>lurnelly</title>
  <style>
    :root { color-scheme: light; --border: #d6d6d6; --muted: #626262; --ok: #166534; --bad: #991b1b; --bg: #f7f7f7; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 0; color: #171717; background: #fff; }
    main { width: min(720px, calc(100% - 32px)); margin: 28px auto; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 18px; border-bottom: 1px solid var(--border); }
    h1 { margin: 0; font-size: 28px; font-weight: 700; }
    section { padding: 22px 0; border-bottom: 1px solid var(--border); }
    button { min-height: 38px; padding: 0 14px; border: 1px solid #999; border-radius: 6px; background: #fff; color: #171717; font: inherit; cursor: pointer; }
    button:hover:not(:disabled) { background: #f1f1f1; }
    button.primary { border-color: #14532d; background: #166534; color: #fff; }
    button.primary:hover:not(:disabled) { background: #14532d; }
    button.danger { border-color: #7f1d1d; color: #7f1d1d; }
    button:disabled { cursor: not-allowed; opacity: .45; }
    .status { display: flex; align-items: center; gap: 8px; color: var(--muted); }
    .dot { width: 12px; height: 12px; border-radius: 999px; background: #a3a3a3; display: inline-block; }
    .dot.ok { background: var(--ok); }
    .dot.bad { background: var(--bad); }
    .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .qr-box { width: min(100%, 328px); min-height: 328px; margin: 0 auto; display: grid; place-items: center; border: 1px solid var(--border); border-radius: 8px; background: #fff; }
    .qr-box img { width: 280px; height: 280px; image-rendering: pixelated; }
    .muted { color: var(--muted); }
    .error { color: var(--bad); }
    .message { min-height: 24px; margin: 12px 0 0; text-align: center; }
    nav { padding-top: 16px; text-align: center; }
    a { color: #075985; text-decoration: none; }
    a:hover { text-decoration: underline; }
    @media (max-width: 720px) {
      header { align-items: flex-start; flex-direction: column; }
      .actions { grid-template-columns: 1fr; }
      .qr-box { min-height: 304px; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>lurnelly</h1>
      <div class="status"><span id="statusDot" class="dot"></span><strong id="statusLabel">Cargando</strong></div>
    </header>

    <section>
      <div class="qr-box">
        <img id="qrImage" alt="WhatsApp QR" hidden>
        <span id="qrEmpty" class="muted">Sin QR activo</span>
      </div>
      <p id="controlMessage" class="message muted"></p>
    </section>

    <section>
      <div class="actions">
        <button id="loginBtn" class="primary" data-action="login">Conectar</button>
        <button id="logoutBtn" class="danger" data-action="logout">Cerrar sesion</button>
        <button id="restartBtn" data-action="restart">Reiniciar</button>
        <button id="refreshBtn" data-action="refresh">Actualizar config</button>
      </div>
    </section>

    <nav><a href="/info">Informacion</a></nav>
  </main>
  <script>
    const els = {
      statusDot: document.getElementById('statusDot'),
      statusLabel: document.getElementById('statusLabel'),
      loginBtn: document.getElementById('loginBtn'),
      logoutBtn: document.getElementById('logoutBtn'),
      restartBtn: document.getElementById('restartBtn'),
      refreshBtn: document.getElementById('refreshBtn'),
      controlMessage: document.getElementById('controlMessage'),
      qrImage: document.getElementById('qrImage'),
      qrEmpty: document.getElementById('qrEmpty'),
    };

    function setButtons(disabled) {
      els.loginBtn.disabled = disabled;
      els.logoutBtn.disabled = disabled;
      els.restartBtn.disabled = disabled;
      els.refreshBtn.disabled = disabled;
    }

    // Mensaje transitorio del resultado de una accion; sin esto loadStatus()
    // re-renderiza y borra el mensaje antes de que se pueda leer.
    let notice = null;

    function setNotice(text, isError) {
      notice = { text: text, error: Boolean(isError), until: Date.now() + 5000 };
    }

    function activeNotice() {
      return notice && Date.now() < notice.until ? notice : null;
    }

    function render(data) {
      const connected = Boolean(data.conectado);
      const state = data.whatsapp ? data.whatsapp.state : 'unknown';
      const busy = Boolean(data.control && data.control.lifecycleBusy);

      els.statusDot.className = 'dot ' + (connected ? 'ok' : 'bad');
      els.statusLabel.textContent = connected ? 'Conectado' : 'Desconectado';

      if (data.control && data.control.qrImageDataUrl) {
        els.qrImage.src = data.control.qrImageDataUrl;
        els.qrImage.hidden = false;
        els.qrEmpty.hidden = true;
      } else {
        els.qrImage.removeAttribute('src');
        els.qrImage.hidden = true;
        els.qrEmpty.hidden = false;
        els.qrEmpty.textContent = state === 'initializing' || state === 'clearing_session' ? 'Preparando QR' : 'Sin QR activo';
      }

      els.loginBtn.disabled = busy || connected || state === 'initializing' || state === 'qr';
      els.logoutBtn.disabled = busy || !(data.control && data.control.active);
      els.restartBtn.disabled = busy;
      els.refreshBtn.disabled = busy;

      const error = data.whatsapp && data.whatsapp.lastError;
      const n = activeNotice();
      els.controlMessage.className = (n ? n.error : Boolean(error)) ? 'error' : 'muted';
      els.controlMessage.textContent = busy
        ? 'Procesando...'
        : (n ? n.text : (error || (state === 'qr' ? 'Escanea el QR' : '')));
    }

    async function loadStatus() {
      try {
        const response = await fetch('/control/status', { cache: 'no-store' });
        if (!response.ok) throw new Error('Control local no disponible');
        const data = await response.json();
        render(data);
      } catch (error) {
        setButtons(true);
        els.statusDot.className = 'dot bad';
        els.statusLabel.textContent = 'Control no disponible';
        els.controlMessage.className = 'error';
        els.controlMessage.textContent = error.message;
      }
    }

    async function runAction(action) {
      setButtons(true);
      els.controlMessage.className = 'muted';
      els.controlMessage.textContent = 'Procesando...';

      try {
        const response = await fetch('/control/' + action, { method: 'POST' });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error || 'Action failed');
        }
        if (action === 'refresh') {
          setNotice('Configuracion actualizada', false);
        }
      } catch (error) {
        setNotice(error.message, true);
      } finally {
        loadStatus();
      }
    }

    document.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => runAction(button.dataset.action));
    });

    loadStatus();
    setInterval(loadStatus, 3000);
  </script>
</body>
</html>`);
});

app.get('/info', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>lurnelly - informacion</title>
  <style>
    :root { color-scheme: light; --border: #d6d6d6; --muted: #626262; --bg: #f7f7f7; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; margin: 0; color: #171717; background: #fff; }
    main { width: min(960px, calc(100% - 32px)); margin: 28px auto; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 18px; border-bottom: 1px solid var(--border); }
    h1 { margin: 0; font-size: 24px; font-weight: 700; }
    h2 { margin: 0 0 12px; font-size: 17px; }
    section { padding: 20px 0; border-bottom: 1px solid var(--border); }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 24px; }
    .row span { display: block; color: var(--muted); font-size: 13px; margin-bottom: 4px; }
    .row strong { font-size: 15px; overflow-wrap: anywhere; }
    pre { min-height: 180px; padding: 12px; overflow: auto; white-space: pre-wrap; background: var(--bg); border: 1px solid var(--border); border-radius: 6px; }
    a { color: #075985; text-decoration: none; }
    a:hover { text-decoration: underline; }
    @media (max-width: 720px) {
      header { align-items: flex-start; flex-direction: column; }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>Informacion</h1>
      <a href="/">Control</a>
    </header>

    <section>
      <h2>WhatsApp</h2>
      <div class="grid">
        <div class="row"><span>Estado</span><strong id="connectedValue">-</strong></div>
        <div class="row"><span>Cliente</span><strong id="clientStateValue">-</strong></div>
        <div class="row"><span>Cuenta</span><strong id="accountValue">-</strong></div>
        <div class="row"><span>Ultimo QR</span><strong id="lastQrValue">-</strong></div>
        <div class="row"><span>Ultima limpieza</span><strong id="cleanupValue">-</strong></div>
        <div class="row"><span>Error</span><strong id="errorValue">-</strong></div>
      </div>
    </section>

    <section>
      <h2>Servicio</h2>
      <div class="grid">
        <div class="row"><span>Version</span><strong id="versionValue">-</strong></div>
        <div class="row"><span>Auth</span><strong id="authValue">-</strong></div>
        <div class="row"><span>API</span><strong id="apiValue">-</strong></div>
        <div class="row"><span>Grupos pendientes</span><strong id="pendingValue">-</strong></div>
        <div class="row"><span>Locks activos</span><strong id="locksValue">-</strong></div>
        <div class="row"><span>Version check</span><strong id="versionStatusValue">-</strong></div>
        <div class="row"><span>Config</span><strong id="configValue">-</strong></div>
      </div>
    </section>

    <section>
      <h2>Estado</h2>
      <pre id="rawStatus">{}</pre>
    </section>
  </main>
  <script>
    const els = {
      connectedValue: document.getElementById('connectedValue'),
      clientStateValue: document.getElementById('clientStateValue'),
      accountValue: document.getElementById('accountValue'),
      lastQrValue: document.getElementById('lastQrValue'),
      cleanupValue: document.getElementById('cleanupValue'),
      errorValue: document.getElementById('errorValue'),
      versionValue: document.getElementById('versionValue'),
      authValue: document.getElementById('authValue'),
      apiValue: document.getElementById('apiValue'),
      pendingValue: document.getElementById('pendingValue'),
      locksValue: document.getElementById('locksValue'),
      versionStatusValue: document.getElementById('versionStatusValue'),
      configValue: document.getElementById('configValue'),
      rawStatus: document.getElementById('rawStatus'),
    };

    function value(text) {
      return text === null || text === undefined || text === '' ? '-' : String(text);
    }

    function render(data) {
      const versionStatus = data.config && data.config.versionStatus ? data.config.versionStatus : {};
      els.connectedValue.textContent = data.conectado ? 'Conectado' : 'Desconectado';
      els.clientStateValue.textContent = value(data.whatsapp && data.whatsapp.state);
      els.accountValue.textContent = value(data.account && data.account.pushname);
      els.lastQrValue.textContent = value(data.lastQrAt);
      els.cleanupValue.textContent = value(data.whatsapp && data.whatsapp.lastSessionCleanupAt);
      els.errorValue.textContent = value(data.whatsapp && data.whatsapp.lastError);
      els.versionValue.textContent = value(versionStatus.current || (data.config && data.config.botVersion));
      els.authValue.textContent = value(data.config && data.config.authMode);
      els.apiValue.textContent = value(data.config && data.config.apiUrl);
      els.pendingValue.textContent = value(data.pending && data.pending.pendingConteos);
      els.locksValue.textContent = value(data.handler && data.handler.activeGroupLocks);
      els.versionStatusValue.textContent = value(versionStatus.status || (versionStatus.updateAvailable ? 'update' : 'current'));
      const config = data.config || {};
      els.configValue.textContent = config.lastFetchError
        ? 'error: ' + config.lastFetchError
        : (config.cacheLoaded ? 'cargada' : 'sin cargar');
      els.rawStatus.textContent = JSON.stringify(data, null, 2);
    }

    async function loadStatus() {
      const response = await fetch('/control/status', { cache: 'no-store' });
      if (!response.ok) return;
      render(await response.json());
    }

    loadStatus();
    setInterval(loadStatus, 3000);
  </script>
</body>
</html>`);
});

app.get('/control/status', (req, res) => {
  if (!requireLocalControl(req, res)) return;

  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, ...getControlStatus() });
});

app.post('/control/login', async (req, res) => {
  if (!requireLocalControl(req, res)) return;

  try {
    if (client && ['initializing', 'qr', 'ready'].includes(clientState)) {
      return res.json({ ok: true, ...getControlStatus() });
    }

    if (client) {
      await restartClient('login');
    } else {
      await startClient('login');
    }

    return res.json({ ok: true, ...getControlStatus() });
  } catch (error) {
    return sendControlError(res, error);
  }
});

app.post('/control/logout', async (req, res) => {
  if (!requireLocalControl(req, res)) return;

  try {
    await logoutClient();
    return res.json({ ok: true, ...getControlStatus() });
  } catch (error) {
    return sendControlError(res, error);
  }
});

app.post('/control/restart', async (req, res) => {
  if (!requireLocalControl(req, res)) return;

  try {
    await restartClient('control');
    return res.json({ ok: true, ...getControlStatus() });
  } catch (error) {
    return sendControlError(res, error);
  }
});

async function handleConfigRefresh(req, res) {
  if (!requireLocalControl(req, res)) return;

  try {
    const result = await refreshGrupos({ source: 'manual' });
    checkVersion({ source: 'manual' }).catch((err) => console.error('[manual] error en version check:', err));

    if (!result.ok) {
      return res.status(502).json({
        error: `No se pudo actualizar la configuracion: ${result.error || 'API no disponible'}`,
        ...getControlStatus(),
      });
    }

    return res.json({ ok: true, ...getControlStatus() });
  } catch (error) {
    return sendControlError(res, error);
  }
}

app.post('/control/refresh', handleConfigRefresh);

// Alias del viejo webhook del dashboard. En produccion el bot no es alcanzable
// desde internet, asi que esto solo sirve como disparador manual (loopback o
// tunel SSH con BOT_ADMIN_KEY). El dashboard ya no lo llama.
app.post('/refresh', handleConfigRefresh);

// Healthcheck ??til para Fly.io / monitoreo
app.get('/health', (_req, res) => {
  res.json({ ok: true, ...getHealthStatus() });
});

app.get('/status', (req, res) => {
  if (!requireAdminKey(req, res)) return;
  res.json({ ok: true, ...getRuntimeStatus() });
});

app.get('/groups', async (req, res) => {
  if (!requireAdminKey(req, res)) return;

  if (!conectado) {
    return res.status(503).json({ error: 'WhatsApp no conectado' });
  }

  try {
    const [chats, gruposConfig] = await Promise.all([
      client.getChats(),
      getGrupos(),
    ]);

    const groups = chats
      .filter((chat) => chat.isGroup)
      .map((chat) => {
        const id = chat.id?._serialized;
        return {
          id,
          name: chat.name,
          participants: chat.participants?.length || null,
          configured: Boolean(gruposConfig[id]),
          configName: gruposConfig[id]?.nombre || null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    res.json({ ok: true, groups });
  } catch (error) {
    console.error('[bot] error listando grupos:', error);
    res.status(500).json({ error: 'Error listando grupos' });
  }
});

app.listen(BOT_PORT, BOT_HOST, () => {
  const displayHost = BOT_HOST === '0.0.0.0' ? 'localhost' : BOT_HOST;
  console.log(`[bot] servidor HTTP en http://${displayHost}:${BOT_PORT} (host ${BOT_HOST})`);
});

// Init

startClient('startup').catch((error) => {
  console.error('[bot] error iniciando cliente:', error);
});




