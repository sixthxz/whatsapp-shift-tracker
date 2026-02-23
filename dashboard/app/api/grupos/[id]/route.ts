import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { notifyBotConfigUpdate } from '@/lib/notify-bot'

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
        u.email           AS usuario_email
      FROM grupos g
      LEFT JOIN usuarios u ON g.usuario_id = u.id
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
    const { nombre, whatsapp_group_id, usuario_id, costo_por_foto, costo_especial, limite_fotos, activo } =
      await request.json()

    if (usuario_id) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      if (!uuidRegex.test(usuario_id)) {
        return NextResponse.json({ error: 'ID de usuario inválido' }, { status: 400 })
      }
    }

    const result = await sql`
      UPDATE grupos
      SET
        nombre             = COALESCE(${nombre}, nombre),
        whatsapp_group_id  = COALESCE(${whatsapp_group_id}, whatsapp_group_id),
        usuario_id         = COALESCE(${usuario_id}::uuid, usuario_id),
        costo_base         = COALESCE(${costo_por_foto}, costo_base),
        costo_especial     = COALESCE(${costo_especial}, costo_especial),
        limite_mensajes    = ${limite_fotos},
        activo             = COALESCE(${activo}, activo),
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

    notifyBotConfigUpdate()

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

  notifyBotConfigUpdate()

  return NextResponse.json({ success: true })
}