const ajustesPorGrupo = {};
const { getGrupos, guardarTurno } = require('./config');
const { generateReport, calcularConteo } = require('./helpers');

async function onMessage(client, msg, conectado) {
  if (!conectado) return;

  const chat = await msg.getChat();
  const contenido = msg.body?.trim().toLowerCase();
  const chatId = chat.id._serialized;

  // Obtener grupos actualizados
  const grupos = await getGrupos();
  const grupoConfig = grupos[chatId];
  
  if (!chat.isGroup || !grupoConfig) return;

  const limiteMensajes = grupoConfig.limiteMensajes || 250;

  if (contenido === 'conteo') {
    console.log("====== COMANDO: CONTEO ======");
    console.log("Chat ID:", chatId);
    console.log("Grupo detectado:", grupoConfig.nombre);
    console.log("================================");

    const resultadoConteo = await calcularConteo(chat, {
      costoBase: grupoConfig.costoBase,
      costoEspecial: grupoConfig.costoEspecial,
      limite: limiteMensajes
    });

    const {
      cantidadImagenes,
      entregasEspeciales,
      ajusteEspecial,
      gananciasBase,
      recolecciones,
      deducciones,
      extras,
      cierreModificado
    } = resultadoConteo;

    const totalRecolecciones = recolecciones.reduce((acc, r) => acc + (r.cantidad || 1), 0);
    const montoRecolecciones = recolecciones.reduce((acc, r) => acc + (r.monto * (r.cantidad || 1)), 0);
    const deduccionesTotales = deducciones.reduce((acc, r) => acc + r.monto, 0);
    const extrasTotales = extras.reduce((acc, r) => acc + r.monto, 0);

    const corteInicial = gananciasBase + ajusteEspecial + montoRecolecciones;
    const corteFinal = corteInicial - deduccionesTotales + extrasTotales;

    const formatoRecolecciones = recolecciones
      .map(r => {
        const hora = new Date(r.timestamp * 1000).toLocaleTimeString(
          "es-MX",
          {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZone: "America/Mexico_City"
          }
        );
        return `• ${r.cantidad} de $${r.monto} ( ${hora} )`;
      })
      .join("\n");

    ajustesPorGrupo[chatId] = {
      cantidadImagenes,
      entregasEspeciales,
      ajusteEspecial,
      gananciasBase,
      recolecciones,
      ajustes: ajusteEspecial,
      ganancias: gananciasBase + ajusteEspecial,
      deducciones,
      extras,
      cierreModificado
    };

    await msg.reply(
      `Se contaron un total de *${cantidadImagenes} imágenes*.\n\n` +
      `📦 *Total préstamos a dom: $${gananciasBase + ajusteEspecial}*\n\n` +
      `📦 *Recolecciones:*\n${formatoRecolecciones}\n` +
      `Total: *${totalRecolecciones}* → *$${montoRecolecciones}*\n\n` +
      `💵 *Corte inicial: $${corteInicial}*\n` +
      (extras?.length
        ? `📈 *Extras:*\n` +
          extras.reverse().map(extra => `- ${extra.contexto}: *+$${extra.monto}*`).join('\n')
        : '') + `\n` +
      (deducciones?.length
        ? `💸 *Deducciones:* \n` +
          deducciones.reverse().map(d => `- ${d.contexto}: *-$${d.monto}*`).join('\n')
        : '') + `\n\n` +
      `💰 *Corte final: $${corteFinal}*\n\n` +
      `Envía un punto (.) para cerrar el turno y enviar el reporte.`
    );
    return;
  }

  // ===========================
  //       CIERRE DEL TURNO
  // ===========================
  if (contenido === '.') {
    const data = ajustesPorGrupo[chatId];
    if (!data) {
      await msg.reply('No hay conteo previo para cerrar.');
      return;
    }

    const totalRecolecciones = data.recolecciones.reduce((acc, r) => acc + (r.cantidad || 1), 0);
    const montoRecolecciones = data.recolecciones.reduce((acc, r) => acc + (r.monto * (r.cantidad || 1)), 0);
    let gananciaFinal = data.ganancias + montoRecolecciones;

    const ahora = new Date();
    const opciones = { timeZone: 'America/Mexico_City', hour12: true };
    const fecha = ahora.toLocaleDateString('es-MX', opciones);
    const hora = ahora.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', ...opciones });

    const encabezado = `*${grupoConfig.nombre} turno cerrado el día ${fecha} a las ${hora}*`;

    let resumen = `${encabezado}\n\nResumen del turno:\n\n`;

    // ⚠️ CAMBIO: Advertencia visual de recierre
    if (data.cierreModificado) {
      resumen += `\n⚠️ *_RECIERRE DETECTADO_*\n`;
      resumen += `_El turno anterior ha sido descartado._\n`;
      resumen += `_Este reporte contiene la información correcta._\n\n`;
    }

    resumen +=
      `*📦 Entregas totales: ${data.cantidadImagenes}*\n` +
      `- Entregas $${grupoConfig.costoBase}: *${data.cantidadImagenes - data.entregasEspeciales}* → Total *$${(data.cantidadImagenes - data.entregasEspeciales) * grupoConfig.costoBase}*\n` +
      `- Entregas $${grupoConfig.costoEspecial}: *${data.entregasEspeciales}* → Total *$${data.ajustes + (data.entregasEspeciales * grupoConfig.costoBase)}*\n\n` +
      `Total de Préstamos a Dom: *$${data.gananciasBase + data.ajustes}*\n\n` +
      `📦 Recolecciones: *${totalRecolecciones}* → Total *$${montoRecolecciones}*\n`;

    resumen += `\n💵 *Corte inicial: $${data.gananciasBase + data.ajustes + montoRecolecciones}*\n`;

    if (data.deducciones?.length) {
      resumen += `💸 *Deducciones:*\n`;
      let deduccionesTotales = 0;
      for (const d of data.deducciones) {
        resumen += `- ${d.contexto}: -$${d.monto}\n`;
        deduccionesTotales += d.monto;
      }
      resumen += `\n💸 *Deducciones totales: -$${Math.abs(deduccionesTotales)}*\n`;
      gananciaFinal -= deduccionesTotales;
    }

    if (data.extras?.length) {
      resumen += `\n📈 *Extras:*\n`;
      let extrasTotales = 0;
      for (const e of data.extras) {
        resumen += `- ${e.contexto}: +$${e.monto}\n`;
        extrasTotales += e.monto;
      }
      resumen += `\n📈 *Extras totales: +$${extrasTotales}*\n`;
      gananciaFinal += extrasTotales;
    }

    resumen += `💰 *Corte final: $${gananciaFinal}*\n`;

    // Validar número de teléfono antes de enviar
    if (!grupoConfig.reportPhone || grupoConfig.reportPhone === '0000000000') {
      console.warn('⚠️  Número de reporte no configurado, no se enviará por WhatsApp');
      await msg.reply('⚠️ Turno cerrado pero no se pudo enviar el reporte (número no configurado).');
    } else {
      try {
        const reportResumeTo = generateReport(grupoConfig.reportPhone);
        console.log(`📱 Enviando reporte a: ${reportResumeTo}`);
        
        // Enviar reporte por WhatsApp
        await client.sendMessage(reportResumeTo, resumen);
        await msg.reply('Turno cerrado y reporte enviado.');
      } catch (error) {
        console.error('❌ Error enviando reporte por WhatsApp:', error);
        await msg.reply('⚠️ Turno cerrado pero hubo un error al enviar el reporte por WhatsApp. Revisa los logs.');
      }
    }
    
    // Guardar en base de datos (siempre intentar, incluso si falla el envío)
    const guardado = await guardarTurno(chatId, {
      cantidadImagenes: data.cantidadImagenes,
      entregasEspeciales: data.entregasEspeciales,
      ajusteEspecial: data.ajusteEspecial,
      gananciasBase: data.gananciasBase,
      recolecciones: data.recolecciones,
      deducciones: data.deducciones,
      extras: data.extras,
      cierreModificado: data.cierreModificado
    });
    
    if (guardado) {
      console.log('✅ Turno guardado en base de datos');
      if (data.cierreModificado) {
        console.log('⚠️  Este fue un RECIERRE - el turno anterior fue descartado');
      }
    } else {
      console.warn('⚠️  No se pudo guardar el turno en base de datos');
    }
    
    delete ajustesPorGrupo[chatId];
  }
}

module.exports = { onMessage };