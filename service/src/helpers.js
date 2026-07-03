function getMessageIds(message) {
  return [message?.id?.id, message?.id?._serialized].filter(Boolean);
}

function hasAnyMessageId(message, ids) {
  if (!ids || ids.size === 0) return false;
  return getMessageIds(message).some((id) => ids.has(id));
}

function selectMessagesForConteo(messages, options = {}) {
  const ignoredIds = new Set(options.ignoreMessageIds || []);
  const anchorIds = new Set(options.anchorMessageIds || []);
  let selected = messages;

  if (anchorIds.size > 0) {
    const anchorIndex = messages.findIndex((message) => hasAnyMessageId(message, anchorIds));

    if (anchorIndex >= 0) {
      selected = messages.slice(0, anchorIndex + 1);
    } else if (options.maxTimestamp) {
      selected = messages.filter((message) => message.timestamp <= options.maxTimestamp);
    }
  } else if (options.maxTimestamp) {
    selected = messages.filter((message) => message.timestamp <= options.maxTimestamp);
  }

  if (ignoredIds.size === 0) return selected;

  return selected.filter((message) => !hasAnyMessageId(message, ignoredIds));
}

function generateReport(phoneNumber) {
  const numeroLimpio = phoneNumber.replace(/\D/g, '');
  
  if (numeroLimpio.length < 10) {
    throw new Error('El número debe tener al menos 10 dígitos.');
  }
  
  
  let numeroFinal;
  let codigoPais = '';
  let numeroLocal = '';
  
  // Códigos de país comunes
  const codigosComunes = ['52', '1', '34', '54', '56', '57', '593', '51'];
  
  for (const codigo of codigosComunes) {
    if (numeroLimpio.startsWith(codigo)) {
      codigoPais = codigo;
      numeroLocal = numeroLimpio.slice(codigo.length);
      break;
    }
  }
  
  if (!codigoPais) {
    codigoPais = '52';
    numeroLocal = numeroLimpio;
  }
  
  if (numeroLocal.startsWith('1')) {
    numeroLocal = numeroLocal.slice(1);
  }
  
  numeroFinal = `${codigoPais}1${numeroLocal}`;
  
  console.log(`[helpers] numero convertido: ${phoneNumber} -> ${numeroFinal}@c.us`);
  
  return `${numeroFinal}@c.us`;
}

async function calcularConteo(chat, grupos, options = {}) {
  let mensajes = [];
  try {
    mensajes = await chat.fetchMessages({ limit: grupos.limite || 250 });
  } catch (err) {
    console.error(`[fetch] error: ${err.message} - usando fallback`);
    mensajes = chat.messages?.length ? [...chat.messages] : [];
    console.log(`[fetch] fallback: ${mensajes.length} mensajes disponibles`);
  }
  const mensajesAnalizables = selectMessagesForConteo(mensajes, options);
  const imagenesConEspecial = new Set();
  const recolecciones = [];
  const deducciones = [];
  const extras = [];
  let cantidadImagenes = 0;
  let cierreModificado = false; 
  
  const respuestasEspeciales = new Map();
  for (const m of mensajesAnalizables) {
    if (m.type !== 'revoked' && m.body?.trim() === String(grupos.costoEspecial) && m.hasQuotedMsg) {
      try {
        const quoted = await m.getQuotedMessage();
        if (quoted.hasMedia && quoted._data?.mimetype?.startsWith('image/')) {
          respuestasEspeciales.set(quoted.id.id, true);
        }
      } catch (err) {
        console.warn('[helpers] error al leer mensaje citado:', err);
      }
    }
  }

  for (let i = mensajesAnalizables.length - 1; i >= 0; i--) {
    const m = mensajesAnalizables[i];

    if (m.body?.trim() === 'Turno cerrado y reporte enviado.') {
        const anterior = mensajesAnalizables[i - 1];
        if (anterior?.type === 'revoked') {
          cierreModificado = true;
        }
      }
      
    if (m.body?.trim() === '.') break;

    

    if (m.type !== 'revoked') {
      // R10X5
      const matchMultiple = m.body?.trim().toUpperCase().match(/^R(\d+)X(\d+)$/);
      if (matchMultiple) {
        const monto = parseInt(matchMultiple[1]);
        const cantidad = parseInt(matchMultiple[2]);
        if (!isNaN(monto) && !isNaN(cantidad)) {
          recolecciones.push({
            id: m.id.id,
            monto,
            cantidad,
            timestamp: m.timestamp
          });
        }
      } else {
        // R10
        const match = m.body?.trim().toUpperCase().match(/^R(\d+)$/);
        if (match) {
          const monto = parseInt(match[1]);
          if (!isNaN(monto)) {
            recolecciones.push({
              id: m.id.id,
              monto,
              cantidad: 1,
              timestamp: m.timestamp
            });
          }
        }
      }


      const matchDeduccion = m.body?.trim().match(/^-(\d+)(?:\s+(.+))?$/);
      if (matchDeduccion) {
        const monto = parseInt(matchDeduccion[1]);
        const contexto = matchDeduccion[2]?.trim() || "Sin motivo";
        if (!isNaN(monto)) {
          deducciones.push({ monto, contexto, id: m.id.id });
        }
      }

      const matchExtra = m.body?.trim().match(/^\+(\d+)(?:\s+(.+))?$/);
      if (matchExtra) {
        const monto = parseInt(matchExtra[1]);
        const contexto = matchExtra[2]?.trim() || "Sin motivo";
        if (!isNaN(monto)) {
          extras.push({ monto, contexto, id: m.id.id });
        }
      }

      if (m.hasMedia && m._data?.mimetype?.startsWith('image/')) {
        cantidadImagenes++;
        const id = m.id.id;
        const textoEsEspecial = m.body?.trim() === String(grupos.costoEspecial);
        const respuestaEsEspecial = respuestasEspeciales.has(id);
        if (textoEsEspecial || respuestaEsEspecial) {
          imagenesConEspecial.add(id);
        }
      }
    }
  }

  const entregasEspeciales = imagenesConEspecial.size;
  const ajusteEspecial = entregasEspeciales * (grupos.costoEspecial - grupos.costoBase);
  const gananciasBase = cantidadImagenes * grupos.costoBase;

  return {
    cantidadImagenes,
    entregasEspeciales,
    ajusteEspecial,
    gananciasBase,
    recolecciones,
    deducciones,
    extras,
    cierreModificado,
    _mensajesFetched: mensajes.length,
    _mensajesAnalizados: mensajesAnalizables.length
  };
}

module.exports = { generateReport, calcularConteo, getMessageIds };
