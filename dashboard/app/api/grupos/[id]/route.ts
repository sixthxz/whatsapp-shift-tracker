import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

// Las mutaciones de grupos NO notifican al bot: el bot corre self-hosted sin
// exposicion a internet (por diseno), asi que ningun webhook saliente puede
// alcanzarlo. La config se sincroniza al reiniciar el bot o con el refresh
// manual de su panel local (POST /control/refresh).

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function validateBotInstance(botInstanceId: string | null) {
  if (!botInstanceId) return { ok: true as const }

  if (!uuidRegex.test(botInstanceId)) {
    return { ok: false as const, status: 400, error: 'ID de bot invalido' }
  }

  const botCheck = await sql`
    SELECT id
    FROM bot_instances
    WHERE id = ${botInstanceId}::uuid
    LIMIT 1
  `

  if (botCheck.length === 0) {
    return { ok: false as const, status: 404, error: 'Bot no encontrado' }
  }

  return { ok: true as const }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()

  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const { id } = await params

  let grupos

  if (session.rol === 'admin') {
    grupos = await sql`
      SELECT
        g.*,
        g.costo_base      AS costo_por_foto,
        g.limite_mensajes AS limite_fotos,
        u.nombre          AS usuario_nombre,
        u.email           AS usuario_email,
        bi.nombre         AS bot_instance_nombre,
        bi.activo         AS bot_instance_activo
      FROM grupos g
      LEFT JOIN usuarios u ON g.usuario_id = u.id
      LEFT JOIN bot_instances bi ON g.bot_instance_id = bi.id
      WHERE g.id = ${id}
    `
  } else {
    grupos = await sql`
      SELECT
        *,
        costo_base      AS costo_por_foto,
        limite_mensajes AS limite_fotos
      FROM grupos
      WHERE id = ${id} AND usuario_id = ${session.userId}
    `
  }

  if (grupos.length === 0) {
    return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
  }

  return NextResponse.json({ grupo: grupos[0] })
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()

  if (!session || session.rol !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const { id } = await params

  try {
    const body = await request.json()
    const {
      nombre,
      whatsapp_group_id,
      usuario_id,
      bot_instance_id,
      costo_por_foto,
      costo_especial,
      limite_fotos,
      activo,
    } = body

    if (usuario_id && !uuidRegex.test(usuario_id)) {
      return NextResponse.json({ error: 'ID de usuario invalido' }, { status: 400 })
    }

    const hasBotInstanceUpdate = Object.prototype.hasOwnProperty.call(body, 'bot_instance_id')
    if (hasBotInstanceUpdate) {
      const botValidation = await validateBotInstance(bot_instance_id || null)
      if (!botValidation.ok) {
        return NextResponse.json({ error: botValidation.error }, { status: botValidation.status })
      }
    }

    const usuarioId = usuario_id || null
    const botInstanceId = hasBotInstanceUpdate ? bot_instance_id || null : null
    const activoValue = typeof activo === 'boolean' ? activo : null

    const result = await sql`
      UPDATE grupos
      SET
        nombre             = COALESCE(${nombre}, nombre),
        whatsapp_group_id  = COALESCE(${whatsapp_group_id}, whatsapp_group_id),
        usuario_id         = COALESCE(${usuarioId}::uuid, usuario_id),
        bot_instance_id    = CASE
          WHEN ${hasBotInstanceUpdate}::boolean THEN ${botInstanceId}::uuid
          ELSE bot_instance_id
        END,
        costo_base         = COALESCE(${costo_por_foto}, costo_base),
        costo_especial     = COALESCE(${costo_especial}, costo_especial),
        limite_mensajes    = ${limite_fotos},
        activo             = COALESCE(${activoValue}, activo),
        updated_at         = NOW()
      WHERE id = ${id}
      RETURNING
        *,
        costo_base      AS costo_por_foto,
        limite_mensajes AS limite_fotos
    `

    if (result.length === 0) {
      return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ grupo: result[0] })
  } catch (error) {
    console.error('[grupos] error al actualizar:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()

  if (!session || session.rol !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const { id } = await params

  const result = await sql`
    DELETE FROM grupos
    WHERE id = ${id}
    RETURNING id
  `

  if (result.length === 0) {
    return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}
