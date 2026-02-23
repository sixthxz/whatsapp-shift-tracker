require('dotenv').config();
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const { onMessage } = require('./src/handlers');
const { refreshGrupos } = require('./src/config');

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'bot' }),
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

let conectado = false;

client.on('qr', (qr) => {
  if (!conectado) qrcode.generate(qr, { small: true });
});

client.on('ready', async () => {
  conectado = true;
  console.log('[bot] conectado');

  await refreshGrupos();

  // Patch para evitar crash por chat.markedUnread undefined en whatsapp-web.js
  try {
    await client.pupPage.evaluate(() => {
      if (window.WWebJS && typeof window.WWebJS.sendSeen === 'function') {
        const original = window.WWebJS.sendSeen;
        window.WWebJS.sendSeen = async function (...args) {
          try { return await original.apply(this, args); } catch { return false; }
        };
      }
    });
  } catch {
    // No crítico si el patch falla
  }
});

client.on('auth_failure', () => {
  conectado = false;
  console.error('[bot] error de autenticación');
});

client.on('disconnected', (reason) => {
  conectado = false;
  console.log('[bot] desconectado:', reason);
});

client.on('message', async (msg) => {
  if (!conectado) return;
  try {
    await onMessage(client, msg, conectado);
  } catch (error) {
    console.error('[bot] error procesando mensaje:', error);
    try {
      await msg.reply('Ocurrió un error al procesar el mensaje. Intenta de nuevo.');
    } catch {
      // Silencioso si no se puede responder
    }
  }
});

process.on('unhandledRejection', (reason) => console.error('[bot] unhandledRejection:', reason));
process.on('uncaughtException', (error) => console.error('[bot] uncaughtException:', error));

// ─── Servidor HTTP (webhook de configuración) ──────────────────────────────────
//
// Escucha POSTs del dashboard cuando cambia la config de un grupo.
// Solo opera cuando el bot tiene una URL pública (VPS / Fly.io).
// En local simplemente queda en espera sin afectar ningún flujo existente.

const app = express();
app.use(express.json());

app.post('/refresh', (req, res) => {
  const apiKey = req.headers['x-api-key'];
  const expectedKey = process.env.BOT_API_KEY || 'default-bot-key-change-me';

  if (apiKey !== expectedKey) {
    return res.status(401).json({ error: 'API key inválida' });
  }

  // Invalidar cache de forma asíncrona — no bloqueamos la respuesta
  refreshGrupos().catch((err) => console.error('[bot] error en refresh de config:', err));

  return res.json({ ok: true });
});

// Healthcheck útil para Fly.io / monitoreo
app.get('/health', (_req, res) => {
  res.json({ ok: true, conectado });
});

const BOT_PORT = process.env.BOT_PORT || 3001;
app.listen(BOT_PORT, () => {
  console.log(`[bot] servidor HTTP en puerto ${BOT_PORT}`);
});

// ─── Init ──────────────────────────────────────────────────────────────────────

client.initialize();