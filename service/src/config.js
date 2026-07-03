const fetch = require('node-fetch');
const { getDeviceId, getDeviceLabel } = require('./device-id');

let gruposCache = {};
let cacheLoaded = false;
let cacheLoadedAt = 0;
let lastConfigSignature = '';
let lastFetchOk = null;
let lastFetchError = null;
let lastFetchAt = null;
let fetchPromise = null;
let versionStatus = null;
let versionCheckedAt = null;
let versionPromise = null;

const BOT_VERSION = process.env.BOT_VERSION || require('../package.json').version || '0.0.0';
const BOT_DEVICE_ID = getDeviceId();
const BOT_DEVICE_LABEL = getDeviceLabel();

function getApiUrl() {
  return (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

function getAuthMode() {
  if (process.env.BOT_INSTANCE_TOKEN) return 'instance-token';
  if (process.env.ALLOW_LEGACY_BOT_API_KEY === 'true' && process.env.BOT_API_KEY) return 'legacy-api-key';
  return 'missing';
}

function validateRuntimeConfig() {
  const authMode = getAuthMode();

  if (authMode === 'missing') {
    throw new Error(
      'BOT_INSTANCE_TOKEN is required. Set ALLOW_LEGACY_BOT_API_KEY=true only for a temporary legacy BOT_API_KEY runner.'
    );
  }

  if (authMode === 'legacy-api-key') {
    console.warn('[config] usando BOT_API_KEY legacy; migra este runner a BOT_INSTANCE_TOKEN');
  }

  if (!process.env.API_URL) {
    console.warn('[config] API_URL no configurado; usando http://localhost:3000');
  }
}

function getBotHeaders(extraHeaders = {}) {
  const headers = {
    'x-bot-version': BOT_VERSION,
    'x-bot-device-id': BOT_DEVICE_ID,
    'x-bot-device-label': BOT_DEVICE_LABEL,
    ...extraHeaders,
  };

  if (process.env.BOT_INSTANCE_TOKEN) {
    headers['x-bot-token'] = process.env.BOT_INSTANCE_TOKEN;
  } else if (process.env.ALLOW_LEGACY_BOT_API_KEY === 'true' && process.env.BOT_API_KEY) {
    headers['x-api-key'] = process.env.BOT_API_KEY;
  }

  return headers;
}

function getConfigSignature(grupos) {
  return JSON.stringify(
    Object.keys(grupos)
      .sort()
      .map((id) => [id, grupos[id]])
  );
}

async function fetchGruposFromAPI(options = {}) {
  const apiUrl = getApiUrl();
  const source = options.source || 'config';

  console.log(`[${source}] fetching grupos from: ${apiUrl}/api/bot/config`);

  try {
    const response = await fetch(`${apiUrl}/api/bot/config`, {
      headers: getBotHeaders(),
    });

    if (response.status === 401 || response.status === 403 || response.status === 409) {
      const body = await response.json().catch(() => ({}));
      const message = body.error || response.statusText;
      console.error(`[${source}] bot access denied: ${message}`);
      return { grupos: {}, cacheable: true, denied: true, error: `acceso denegado: ${message}` };
    }

    if (!response.ok) {
      console.error(`[${source}] error fetching grupos: ${response.status} ${response.statusText}`);
      return { grupos: null, cacheable: false, error: `HTTP ${response.status} ${response.statusText}` };
    }

    const data = await response.json();

    if (!data.grupos || typeof data.grupos !== 'object') {
      console.error(`[${source}] API response missing grupos field`);
      return { grupos: null, cacheable: false, error: 'respuesta sin campo grupos' };
    }

    const grupoCount = Object.keys(data.grupos).length;
    const signature = getConfigSignature(data.grupos);
    const changed = signature !== lastConfigSignature;

    console.log(`[${source}] ${grupoCount} grupos cargados${changed ? ' (cambios detectados)' : ' (sin cambios)'}`);

    return { grupos: data.grupos, cacheable: true, signature, changed };
  } catch (error) {
    console.error(`[${source}] error conectando con API:`, error.message);
    return { grupos: null, cacheable: false, error: error.message };
  }
}

async function checkVersion(options = {}) {
  const source = options.source || 'version';
  const apiUrl = getApiUrl();

  if (versionPromise) return versionPromise;

  versionPromise = (async () => {
    try {
      const response = await fetch(`${apiUrl}/api/bot/version`, {
        headers: getBotHeaders(),
      });

      if (response.status === 401 || response.status === 403 || response.status === 409) {
        const body = await response.json().catch(() => ({}));
        console.error(`[${source}] version check denied: ${body.error || response.statusText}`);
        versionStatus = {
          status: 'denied',
          error: body.error || response.statusText,
          current: BOT_VERSION,
        };
        versionCheckedAt = Date.now();
        return versionStatus;
      }

      if (!response.ok) {
        console.error(`[${source}] version check error: ${response.status} ${response.statusText}`);
        return versionStatus;
      }

      const data = await response.json();
      versionStatus = data;
      versionCheckedAt = Date.now();

      if (data.unsupported) {
        console.warn(`[${source}] version obsoleta: ${data.current} < minimo ${data.minimum}`);
      } else if (data.updateAvailable) {
        console.log(`[${source}] update disponible: ${data.current} -> ${data.latest}`);
      } else {
        console.log(`[${source}] version OK: ${data.current || BOT_VERSION}`);
      }

      return versionStatus;
    } catch (error) {
      console.error(`[${source}] error conectando version check:`, error.message);
      return versionStatus;
    } finally {
      versionPromise = null;
    }
  })();

  return versionPromise;
}

// La configuracion se carga una sola vez (al arrancar el bot) y se mantiene en
// memoria sin TTL. Cambios en el dashboard se aplican reiniciando el bot o con
// el refresh manual del panel local (POST /control/refresh).
async function loadGrupos(options = {}) {
  const source = options.source || 'config';

  if (fetchPromise) {
    console.log(`[${source}] fetch en progreso, esperando...`);
    await fetchPromise;
    return gruposCache;
  }

  fetchPromise = (async () => {
    try {
      const apiResult = await fetchGruposFromAPI({ source });

      lastFetchAt = Date.now();

      if (apiResult.cacheable) {
        gruposCache = apiResult.grupos || {};
        cacheLoaded = true;
        cacheLoadedAt = Date.now();
        if (apiResult.signature) lastConfigSignature = apiResult.signature;
        // Acceso denegado cachea un mapa vacio (comportamiento documentado)
        // pero se reporta como fallo para que el refresh manual lo muestre.
        lastFetchOk = !apiResult.denied;
        lastFetchError = apiResult.denied ? apiResult.error : null;
        console.log(`[${source}] configuracion cargada`);
        return;
      }

      lastFetchOk = false;
      lastFetchError = apiResult.error || 'API no disponible';

      // Error de red/5xx: se conserva el cache anterior (si existia) y
      // cacheLoaded queda como estaba, asi el proximo comando o refresh
      // manual reintenta si nunca se logro cargar.
      if (Object.keys(gruposCache).length > 0) {
        console.warn(`[${source}] usando cache anterior (API no disponible)`);
      } else {
        console.warn(`[${source}] no se pudo cargar configuracion`);
      }
    } finally {
      fetchPromise = null;
    }
  })();

  await fetchPromise;
  return gruposCache;
}

async function getGrupos(options = {}) {
  if (cacheLoaded) {
    return gruposCache;
  }

  return loadGrupos(options);
}

async function guardarTurno(whatsappGroupId, dataTurno) {
  const apiUrl = getApiUrl();

  console.log(`[config] guardando turno: ${whatsappGroupId}`);

  try {
    const response = await fetch(`${apiUrl}/api/bot/turnos`, {
      method: 'POST',
      headers: getBotHeaders({
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({
        whatsapp_group_id: whatsappGroupId,
        ...dataTurno,
      }),
    });

    if (response.status === 401 || response.status === 403 || response.status === 409) {
      const body = await response.json().catch(() => ({}));
      console.error(`[config] bot access denied while saving turno: ${body.error || response.statusText}`);
      return false;
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ status: response.status }));
      console.error('[config] error guardando turno:', error);
      return false;
    }

    const result = await response.json();
    console.log(`[config] turno guardado (id: ${result.turnoId})`);

    if (result.advertencia) {
      console.warn(`[config] ${result.advertencia}`);
    }

    return true;
  } catch (error) {
    console.error('[config] error conectando con API:', error.message);
    return false;
  }
}

async function refreshGrupos(options = {}) {
  const source = options.source || 'config';
  console.log(`[${source}] forzando actualizacion de configuracion`);

  const grupos = await loadGrupos({ source });
  return { grupos, ok: lastFetchOk === true, error: lastFetchError };
}

function getConfigStatus() {
  return {
    cacheLoaded,
    cacheLoadedAt,
    lastFetchOk,
    lastFetchError,
    lastFetchAt,
    apiUrl: getApiUrl(),
    authMode: getAuthMode(),
    botVersion: BOT_VERSION,
    versionStatus,
    versionCheckedAt,
    deviceId: BOT_DEVICE_ID,
    deviceLabel: BOT_DEVICE_LABEL,
    usingInstanceToken: Boolean(process.env.BOT_INSTANCE_TOKEN),
    usingLegacyApiKey: !process.env.BOT_INSTANCE_TOKEN && process.env.ALLOW_LEGACY_BOT_API_KEY === 'true',
  };
}

module.exports = {
  getGrupos,
  guardarTurno,
  refreshGrupos,
  checkVersion,
  getConfigStatus,
  getBotHeaders,
  validateRuntimeConfig,
};
