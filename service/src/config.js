const fetch = require('node-fetch');

// Cache de configuración (sin expiración por tiempo)
let gruposCache = {};
let cacheLoaded = false;

// 🔒 Promise lock para evitar múltiples llamadas simultáneas
let fetchPromise = null;

/**
 * Obtiene la configuración actualizada desde la API
 */
async function fetchGruposFromAPI() {
  const apiUrl = process.env.API_URL || 'http://localhost:3000';
  const apiKey = process.env.BOT_API_KEY || 'default-bot-key-change-me';
  
  console.log(`🔄 UPDATE: Fetching grupos from: ${apiUrl}/api/bot/config`);
  
  try {
    const response = await fetch(`${apiUrl}/api/bot/config`, {
      headers: {
        'x-api-key': apiKey
      }
    });
    
    if (!response.ok) {
      console.error(`❌ ERROR: Error fetching grupos from API: ${response.status} ${response.statusText}`);
      return null;
    }
    
    const data = await response.json();
    
    if (!data.grupos) {
      console.error('❌ ERROR: API response missing grupos field');
      return null;
    }
    
    const grupoCount = Object.keys(data.grupos).length;
    console.log(`✅ PASS: Loaded ${grupoCount} grupos from API`);
    
    return data.grupos;
  } catch (error) {
    console.error('❌ ERROR: Error connecting to API:', error.message);
    return null;
  }
}

/**
 * Obtiene la configuración de grupos
 * Solo hace fetch la primera vez, después usa cache hasta que se invalide explícitamente
 * 🔒 Protegido contra race conditions
 */
async function getGrupos() {
  // Si ya está cargado, usar cache inmediatamente
  if (cacheLoaded && Object.keys(gruposCache).length > 0) {
    return gruposCache;
  }
  
  // 🔒 Si hay un fetch en progreso, esperar a que termine
  if (fetchPromise) {
    console.log('⏳ WAIT: Fetch en progreso, esperando...');
    await fetchPromise;
    return gruposCache;
  }
  
  // 🔒 Crear nueva promesa de fetch y guardarla
  fetchPromise = (async () => {
    try {
      // Intentar obtener desde la API
      const apiGrupos = await fetchGruposFromAPI();
      
      if (apiGrupos) {
        gruposCache = apiGrupos;
        cacheLoaded = true;
        console.log('✅ PASS: Configuración de grupos cargada desde API');
        return;
      }
      
      // Si falla y hay cache previo, usarlo
      if (Object.keys(gruposCache).length > 0) {
        console.warn('⚠️  WARN: Usando configuración en cache (API no disponible)');
        return;
      }
      
      // Si falla y no hay cache, advertir
      console.warn('⚠️  WARN: No se pudo cargar ninguna configuración');
    } finally {
      // 🔒 Limpiar la promesa al terminar
      fetchPromise = null;
    }
  })();
  
  // Esperar a que termine el fetch
  await fetchPromise;
  return gruposCache;
}

/**
 * Guarda un turno cerrado en la base de datos
 */
async function guardarTurno(whatsappGroupId, dataTurno) {
  const apiUrl = process.env.API_URL || 'http://localhost:3000';
  const apiKey = process.env.BOT_API_KEY || 'default-bot-key-change-me';
  
  console.log(`💾 SAVE: Guardando turno para grupo: ${whatsappGroupId}`);
  
  try {
    const response = await fetch(`${apiUrl}/api/bot/turnos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey
      },
      body: JSON.stringify({
        whatsapp_group_id: whatsappGroupId,
        ...dataTurno
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      console.error('❌ ERROR: Error guardando turno:', error);
      return false;
    }
    
    const result = await response.json();
    console.log(`✅ PASS: Turno guardado en base de datos (ID: ${result.turnoId})`);
    
    // Si hubo recierre, mostrar advertencia
    if (result.advertencia) {
      console.log(`⚠️  ${result.advertencia}`);
    }
    
    return true;
  } catch (error) {
    console.error('❌ ERROR: Error conectando con API para guardar turno:', error.message);
    return false;
  }
}

/**
 * Forzar actualización de cache (llamar cuando se modifica un grupo en el panel)
 * 🔒 También protegido contra llamadas simultáneas
 */
async function refreshGrupos() {
  console.log('🔄 UPDATE: Forzando actualización de configuración...');
  
  // Limpiar cache
  gruposCache = {};
  cacheLoaded = false;
  
  // 🔒 Si hay un fetch en progreso, cancelarlo (resetear promesa)
  fetchPromise = null;
  
  // Obtener nueva configuración
  return await getGrupos();
}

module.exports = { 
  getGrupos,
  guardarTurno,
  refreshGrupos
};