// Prueba manual de conectividad/auth contra el dashboard usando las mismas
// credenciales que el bot (BOT_INSTANCE_TOKEN + device id). Uso: node test-api.js
require('dotenv').config();
const fetch = require('node-fetch');
const { getBotHeaders, validateRuntimeConfig } = require('./src/config');

async function testAPI() {
  validateRuntimeConfig();

  const apiUrl = (process.env.API_URL || 'http://localhost:3000').replace(/\/+$/, '');
  console.log(`Probando ${apiUrl}/api/bot/config ...`);

  const response = await fetch(`${apiUrl}/api/bot/config`, {
    headers: getBotHeaders(),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error(`Error ${response.status}: ${data.error || response.statusText}`);
    process.exitCode = 1;
    return;
  }

  const grupoCount = Object.keys(data.grupos || {}).length;
  console.log(`API funcionando: ${grupoCount} grupos configurados`);
}

testAPI().catch((error) => {
  console.error('Error:', error.message);
  process.exitCode = 1;
});
