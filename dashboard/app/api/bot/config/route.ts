import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { authenticateBotRequest } from '@/lib/bot-auth'

export async function GET(request: Request) {
  try {
    const auth = await authenticateBotRequest(request)

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const grupos = auth.legacy
      ? await sql`
          SELECT
            g.id,
            g.nombre,
            g.whatsapp_group_id,
            g.costo_base,
            g.costo_especial,
            g.limite_mensajes,
            g.activo,
            u.telefono_reporte
          FROM grupos g
          JOIN usuarios u ON g.usuario_id = u.id
          WHERE g.activo = true
            AND u.activo = true
        `
      : await sql`
          SELECT
            g.id,
            g.nombre,
            g.whatsapp_group_id,
            g.costo_base,
            g.costo_especial,
            g.limite_mensajes,
            g.activo,
            u.telefono_reporte
          FROM grupos g
          JOIN usuarios u ON g.usuario_id = u.id
          WHERE g.activo = true
            AND u.activo = true
            AND (
              g.bot_instance_id = ${auth.bot.id}::uuid
              OR (g.bot_instance_id IS NULL AND g.usuario_id = ${auth.bot.usuario_id})
            )
        `

    const config: Record<string, any> = {}

    for (const grupo of grupos) {
      if (grupo.whatsapp_group_id) {
        config[grupo.whatsapp_group_id] = {
          nombre: grupo.nombre,
          reportPhone: grupo.telefono_reporte || '0000000000',
          costoBase: Number(grupo.costo_base),
          costoEspecial: Number(grupo.costo_especial),
          limiteMensajes: grupo.limite_mensajes || 250,
        }
      }
    }

    return NextResponse.json({
      success: true,
      botInstanceId: auth.legacy ? null : auth.bot.id,
      grupos: config,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[bot/config] error:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateBotRequest(request)

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { whatsapp_group_id, activo } = await request.json()

    if (!whatsapp_group_id) {
      return NextResponse.json({ error: 'whatsapp_group_id es requerido' }, { status: 400 })
    }

    const result = auth.legacy
      ? await sql`
          UPDATE grupos
          SET activo = ${activo !== undefined ? activo : true},
              updated_at = NOW()
          WHERE whatsapp_group_id = ${whatsapp_group_id}
          RETURNING id, nombre, activo
        `
      : await sql`
          UPDATE grupos
          SET activo = ${activo !== undefined ? activo : true},
              updated_at = NOW()
          WHERE whatsapp_group_id = ${whatsapp_group_id}
            AND (
              bot_instance_id = ${auth.bot.id}::uuid
              OR (bot_instance_id IS NULL AND usuario_id = ${auth.bot.usuario_id})
            )
          RETURNING id, nombre, activo
        `

    if (result.length === 0) {
      return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ success: true, grupo: result[0] })
  } catch (error) {
    console.error('[bot/config] error updating group:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
