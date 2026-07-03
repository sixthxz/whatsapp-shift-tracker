const { getGrupos, guardarTurno } = require('./config');
const { generateReport, calcularConteo, getMessageIds } = require('./helpers');
const {
  setPendingConteo,
  getPendingConteo,
  clearPendingConteo,
} = require('./pending-state');

const activeGroupLocks = new Map();

function isBotCommand(contenido) {
  return contenido === 'conteo' || contenido === '.';
}

function getTotals(data) {
  const totalRecolecciones = data.recolecciones.reduce((acc, r) => acc + (r.cantidad || 1), 0);
  const montoRecolecciones = data.recolecciones.reduce((acc, r) => acc + (r.monto * (r.cantidad || 1)), 0);
  const deduccionesTotales = data.deducciones.reduce((acc, d) => acc + d.monto, 0);
  const extrasTotales = data.extras.reduce((acc, e) => acc + e.monto, 0);
  const totalPrestamos = data.gananciasBase + data.ajusteEspecial;
  const corteInicial = totalPrestamos + montoRecolecciones;
  const corteFinal = corteInicial - deduccionesTotales + extrasTotales;

  return {
    totalRecolecciones,
    montoRecolecciones,
    deduccionesTotales,
    extrasTotales,
    totalPrestamos,
    corteInicial,
    corteFinal,
  };
}

function formatRecolecciones(recolecciones) {
  if (!recolecciones.length) return '- Sin recolecciones';

  return recolecciones
    .map((r) => {
      const hora = new Date(r.timestamp * 1000).toLocaleTimeString('es-MX', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'America/Mexico_City',
      });
      return `- ${r.cantidad} de $${r.monto} (${hora})`;
    })
    .join('\n');
}

function formatAjustes(label, items, sign) {
  if (!items.length) return '';

  return `\n${label}:\n` +
    items
      .slice()
      .reverse()
      .map((item) => `- ${item.contexto}: ${sign}$${item.monto}`)
      .join('\n') +
    '\n';
}

function buildConteoReply(data) {
  const totals = getTotals(data);

  return (
    `Se contaron un total de *${data.cantidadImagenes} imagenes*.\n\n` +
    `*Total prestamos a dom: $${totals.totalPrestamos}*\n\n` +
    `*Recolecciones:*\n${formatRecolecciones(data.recolecciones)}\n` +
    `Total: *${totals.totalRecolecciones}* -> *$${totals.montoRecolecciones}*\n\n` +
    `*Corte inicial: $${totals.corteInicial}*\n` +
    formatAjustes('*Extras*', data.extras, '+') +
    formatAjustes('*Deducciones*', data.deducciones, '-') +
    `\n*Corte final: $${totals.corteFinal}*\n\n` +
    'Envia un punto (.) para cerrar el turno y enviar el reporte.'
  );
}

function buildResumenCierre(data, grupoConfig) {
  const totals = getTotals(data);
  const ahora = new Date();
  const opciones = { timeZone: 'America/Mexico_City', hour12: true };
  const fecha = ahora.toLocaleDateString('es-MX', opciones);
  const hora = ahora.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    ...opciones,
  });

  let resumen = `*${grupoConfig.nombre} turno cerrado el dia ${fecha} a las ${hora}*\n\n`;
  resumen += 'Resumen del turno:\n\n';

  if (data.cierreModificado) {
    resumen += '*RECIERRE DETECTADO*\n';
    resumen += 'El turno anterior ha sido descartado.\n';
    resumen += 'Este reporte contiene la informacion correcta.\n\n';
  }

  resumen +=
    `*Entregas totales: ${data.cantidadImagenes}*\n` +
    `- Entregas $${grupoConfig.costoBase}: *${data.cantidadImagenes - data.entregasEspeciales}* -> Total *$${(data.cantidadImagenes - data.entregasEspeciales) * grupoConfig.costoBase}*\n` +
    `- Entregas $${grupoConfig.costoEspecial}: *${data.entregasEspeciales}* -> Total *$${data.ajusteEspecial + (data.entregasEspeciales * grupoConfig.costoBase)}*\n\n` +
    `Total de Prestamos a Dom: *$${totals.totalPrestamos}*\n\n` +
    `Recolecciones: *${totals.totalRecolecciones}* -> Total *$${totals.montoRecolecciones}*\n` +
    `\n*Corte inicial: $${totals.corteInicial}*\n`;

  if (data.deducciones.length) {
    resumen += 'Deducciones:\n';
    for (const d of data.deducciones) {
      resumen += `- ${d.contexto}: -$${d.monto}\n`;
    }
    resumen += `\nDeducciones totales: -$${Math.abs(totals.deduccionesTotales)}\n`;
  }

  if (data.extras.length) {
    resumen += '\nExtras:\n';
    for (const e of data.extras) {
      resumen += `- ${e.contexto}: +$${e.monto}\n`;
    }
    resumen += `\nExtras totales: +$${totals.extrasTotales}\n`;
  }

  resumen += `*Corte final: $${totals.corteFinal}*\n`;
  return resumen;
}

async function withGroupLock(chatId, msg, task) {
  if (activeGroupLocks.has(chatId)) {
    await msg.reply('Ya estoy procesando un comando para este grupo. Intenta de nuevo en unos segundos.');
    return;
  }

  activeGroupLocks.set(chatId, {
    startedAt: Date.now(),
    messageId: msg.id?._serialized || msg.id?.id || null,
  });

  try {
    await task();
  } finally {
    activeGroupLocks.delete(chatId);
  }
}

async function handleConteo(chat, msg, chatId, grupoConfig, limiteMensajes, autor) {
  console.log(`[conteo] ${grupoConfig.nombre} | ${autor}`);

  const resultadoConteo = await calcularConteo(chat, {
    costoBase: grupoConfig.costoBase,
    costoEspecial: grupoConfig.costoEspecial,
    limite: limiteMensajes,
  });

  console.log(`[conteo] ${resultadoConteo._mensajesFetched ?? '?'} mensajes obtenidos, ${resultadoConteo._mensajesAnalizados ?? '?'} analizados`);
  if (resultadoConteo.cierreModificado) console.warn('[conteo] recierre detectado');

  setPendingConteo(chatId, {
    grupoNombre: grupoConfig.nombre,
    autor,
    conteoMessageIds: getMessageIds(msg),
    conteoTimestamp: msg.timestamp || Math.floor(Date.now() / 1000),
  });

  await msg.reply(buildConteoReply(resultadoConteo));
}

async function handleCierre(client, chat, msg, chatId, grupoConfig, limiteMensajes, autor) {
  const pending = getPendingConteo(chatId);

  if (!pending) {
    console.warn(`[cierre] ${grupoConfig.nombre} | ${autor} - sin conteo previo`);
    await msg.reply('No hay conteo previo para cerrar.');
    return;
  }

  console.log(`[cierre] ${grupoConfig.nombre} | ${autor}`);

  const data = await calcularConteo(chat, {
    costoBase: grupoConfig.costoBase,
    costoEspecial: grupoConfig.costoEspecial,
    limite: limiteMensajes,
  }, {
    anchorMessageIds: pending.conteoMessageIds || [],
    maxTimestamp: pending.conteoTimestamp,
    ignoreMessageIds: getMessageIds(msg),
  });

  console.log(`[cierre] ${data._mensajesFetched ?? '?'} mensajes obtenidos, ${data._mensajesAnalizados ?? '?'} analizados`);
  if (data.cierreModificado) console.warn('[cierre] recierre detectado');

  const resumen = buildResumenCierre(data, grupoConfig);

  if (!grupoConfig.reportPhone || grupoConfig.reportPhone === '0000000000') {
    console.warn(`[reporte] ${grupoConfig.nombre} - numero no configurado, omitiendo envio`);
    await msg.reply('Turno cerrado pero no se pudo enviar el reporte (numero no configurado).');
  } else {
    try {
      const reportResumeTo = generateReport(grupoConfig.reportPhone);
      console.log(`[reporte] ${grupoConfig.nombre} -> ${reportResumeTo}`);
      await client.sendMessage(reportResumeTo, resumen);
      await msg.reply('Turno cerrado y reporte enviado.');
      console.log('[reporte] enviado');
    } catch (error) {
      console.error('[reporte] error al enviar:', error.message);
      await msg.reply('Turno cerrado pero hubo un error al enviar el reporte por WhatsApp. Revisa los logs.');
    }
  }

  const guardado = await guardarTurno(chatId, {
    cantidadImagenes: data.cantidadImagenes,
    entregasEspeciales: data.entregasEspeciales,
    ajusteEspecial: data.ajusteEspecial,
    gananciasBase: data.gananciasBase,
    recolecciones: data.recolecciones,
    deducciones: data.deducciones,
    extras: data.extras,
    cierreModificado: data.cierreModificado,
  });

  if (guardado) {
    console.log('[db] turno guardado');
    if (data.cierreModificado) console.warn('[db] recierre - turno anterior descartado');
  } else {
    console.error('[db] error - turno NO guardado');
  }

  clearPendingConteo(chatId);
}

async function onMessage(client, msg, conectado) {
  if (!conectado) return;

  const contenido = msg.body?.trim().toLowerCase();
  if (!isBotCommand(contenido)) return;

  const chat = await msg.getChat();
  if (!chat.isGroup) return;

  const chatId = chat.id._serialized;
  const grupos = await getGrupos();
  const grupoConfig = grupos[chatId];

  if (!grupoConfig) return;

  await withGroupLock(chatId, msg, async () => {
    const limiteMensajes = grupoConfig.limiteMensajes || 250;
    const contact = await msg.getContact();
    const autor = contact.pushname || msg.author;

    if (contenido === 'conteo') {
      await handleConteo(chat, msg, chatId, grupoConfig, limiteMensajes, autor);
      return;
    }

    if (contenido === '.') {
      await handleCierre(client, chat, msg, chatId, grupoConfig, limiteMensajes, autor);
    }
  });
}

function getHandlerStatus() {
  return {
    activeGroupLocks: Array.from(activeGroupLocks.entries()).map(([chatId, value]) => ({
      chatId,
      startedAt: value.startedAt,
      ageMs: Date.now() - value.startedAt,
    })),
  };
}

module.exports = { onMessage, getHandlerStatus };
