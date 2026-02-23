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
  
  console.log(`Número convertido: ${phoneNumber} → ${numeroFinal}@c.us`);
  
  return `${numeroFinal}@c.us`;
}

async function calcularConteo(chat, grupos) {
  const mensajes = await chat.fetchMessages({ limit: grupos.limite || 250 });
  const imagenesConEspecial = new Set();
  const recolecciones = [];
  const deducciones = [];
  const extras = [];
  let cantidadImagenes = 0;
  let cierreModificado = false; 
  
  const respuestasEspeciales = new Map();
  for (const m of mensajes) {
    if (m.type !== 'revoked' && m.body?.trim() === String(grupos.costoEspecial) && m.hasQuotedMsg) {
      try {
        const quoted = await m.getQuotedMessage();
        if (quoted.hasMedia && quoted._data?.mimetype?.startsWith('image/')) {
          respuestasEspeciales.set(quoted.id.id, true);
        }
      } catch (err) {
        console.warn('Error al leer mensaje citado:', err);
      }
    }
  }

  for (let i = mensajes.length - 1; i >= 0; i--) {
    const m = mensajes[i];

    if (m.body?.trim() === 'Turno cerrado y reporte enviado.') {
        const anterior = mensajes[i - 1];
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
    cierreModificado
  };
}

module.exports = { generateReport, calcularConteo };