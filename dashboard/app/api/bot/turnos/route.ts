import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { authenticateBotRequest } from '@/lib/bot-auth'

export async function POST(request: Request) {
  try {
    const auth = await authenticateBotRequest(request)

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const data = await request.json()
    const {
      whatsapp_group_id,
      cantidadImagenes,
      entregasEspeciales,
      ajusteEspecial,
      gananciasBase,
      recolecciones,
      deducciones,
      extras,
      cierreModificado,
    } = data

    if (!whatsapp_group_id) {
      return NextResponse.json({ error: 'whatsapp_group_id es requerido' }, { status: 400 })
    }

    const grupos = auth.legacy
      ? await sql`
          SELECT g.id
          FROM grupos g
          JOIN usuarios u ON g.usuario_id = u.id
          WHERE g.whatsapp_group_id = ${whatsapp_group_id}
            AND g.activo = true
            AND u.activo = true
        `
      : await sql`
          SELECT g.id
          FROM grupos g
          JOIN usuarios u ON g.usuario_id = u.id
          WHERE g.whatsapp_group_id = ${whatsapp_group_id}
            AND g.activo = true
            AND u.activo = true
            AND (
              g.bot_instance_id = ${auth.bot.id}::uuid
              OR (g.bot_instance_id IS NULL AND g.usuario_id = ${auth.bot.usuario_id})
            )
        `

    if (grupos.length === 0) {
      return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
    }

    const grupoId = grupos[0].id

    const totalRecolecciones = recolecciones?.reduce((acc: number, r: any) =>
      acc + (r.cantidad || 1), 0) || 0
    const montoRecolecciones = recolecciones?.reduce((acc: number, r: any) =>
      acc + (r.monto * (r.cantidad || 1)), 0) || 0
    const totalDeducciones = deducciones?.reduce((acc: number, d: any) =>
      acc + d.monto, 0) || 0
    const totalExtras = extras?.reduce((acc: number, e: any) =>
      acc + e.monto, 0) || 0

    if (cierreModificado) {
      const descartados = await sql`
        UPDATE turnos
        SET estado = 'descartado'::estado_turno,
            updated_at = NOW() AT TIME ZONE 'America/Mexico_City'
        WHERE id = (
          SELECT id
          FROM turnos
          WHERE grupo_id = ${grupoId}
            AND estado = 'cerrado'::estado_turno
            AND DATE(fecha_cierre AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City') = CURRENT_DATE
            AND cierre_modificado = false
          ORDER BY fecha_cierre DESC
          LIMIT 1
        )
        RETURNING id, corte_final
      `

      if (descartados.length > 0) {
        console.warn(`[bot/turnos] recierre: turno ${descartados[0].id} descartado ($${descartados[0].corte_final})`)
      }
    }

    const turnoResult = await sql`
      INSERT INTO turnos (
        grupo_id,
        fecha_inicio,
        fecha_cierre,
        total_entregas,
        entregas_especiales,
        ganancia_base,
        ajuste_especial,
        total_recolecciones,
        monto_recolecciones,
        total_deducciones,
        total_extras,
        cierre_modificado,
        estado
      ) VALUES (
        ${grupoId},
        NOW() AT TIME ZONE 'America/Mexico_City',
        NOW() AT TIME ZONE 'America/Mexico_City',
        ${cantidadImagenes},
        ${entregasEspeciales},
        ${gananciasBase},
        ${ajusteEspecial},
        ${totalRecolecciones},
        ${montoRecolecciones},
        ${totalDeducciones},
        ${totalExtras},
        ${cierreModificado || false},
        'cerrado'
      )
      RETURNING id
    `

    const turnoId = turnoResult[0].id

    if (recolecciones && recolecciones.length > 0) {
      await Promise.all(recolecciones.map((rec: any) => sql`
        INSERT INTO recolecciones (turno_id, monto, cantidad, mensaje_id, timestamp)
        VALUES (
          ${turnoId},
          ${rec.monto},
          ${rec.cantidad || 1},
          ${rec.id || null},
          ${new Date(rec.timestamp * 1000)}
        )
      `))
    }

    if (deducciones && deducciones.length > 0) {
      await Promise.all(deducciones.map((ded: any) => sql`
        INSERT INTO deducciones (turno_id, monto, contexto, mensaje_id, timestamp)
        VALUES (
          ${turnoId},
          ${ded.monto},
          ${ded.contexto || 'Sin motivo'},
          ${ded.id || null},
          NOW() AT TIME ZONE 'America/Mexico_City'
        )
      `))
    }

    if (extras && extras.length > 0) {
      await Promise.all(extras.map((extra: any) => sql`
        INSERT INTO extras (turno_id, monto, contexto, mensaje_id, timestamp)
        VALUES (
          ${turnoId},
          ${extra.monto},
          ${extra.contexto || 'Sin motivo'},
          ${extra.id || null},
          NOW() AT TIME ZONE 'America/Mexico_City'
        )
      `))
    }

    return NextResponse.json({
      success: true,
      turnoId,
      mensaje: 'Turno guardado correctamente',
      ...(cierreModificado && { advertencia: 'Recierre detectado. Turno anterior descartado.' }),
    })
  } catch (error) {
    console.error('[bot/turnos] error:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
