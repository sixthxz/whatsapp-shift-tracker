import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { notifyBotConfigUpdate } from '@/lib/notify-bot'

export async function GET() {
  const session = await getSession()

  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  let grupos

  if (session.rol === 'admin') {
    grupos = await sql`
      SELECT
        g.id,
        g.nombre,
        g.whatsapp_group_id,
        g.usuario_id,
        g.costo_base         AS costo_por_foto,
        g.costo_especial,
        g.limite_mensajes    AS limite_fotos,
        g.activo,
        g.created_at,
        g.updated_at,
        u.nombre             AS usuario_nombre,
        u.email              AS usuario_email
      FROM grupos g
      LEFT JOIN usuarios u ON g.usuario_id = u.id
      ORDER BY g.created_at DESC
    `
  } else {
    grupos = await sql`
      SELECT
        g.id,
        g.nombre,
        g.whatsapp_group_id,
        g.usuario_id,
        g.costo_base         AS costo_por_foto,
        g.costo_especial,
        g.limite_mensajes    AS limite_fotos,
        g.activo,
        g.created_at,
        g.updated_at
      FROM grupos g
      WHERE g.usuario_id = ${session.userId}
      ORDER BY g.created_at DESC
    `
  }

  return NextResponse.json({ grupos })
}

export async function POST(request: Request) {
  const session = await getSession()

  if (!session || session.rol !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const { nombre, whatsapp_group_id, usuario_id, costo_por_foto, costo_especial, limite_fotos } =
      await request.json()

    if (!nombre || !usuario_id) {
      return NextResponse.json({ error: 'Nombre y usuario son requeridos' }, { status: 400 })
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(usuario_id)) {
      return NextResponse.json({ error: 'ID de usuario inválido' }, { status: 400 })
    }

    const costoEspecialFinal = costo_especial || (costo_por_foto ? costo_por_foto * 2 : 20.0)

    const result = await sql`
      INSERT INTO grupos (nombre, whatsapp_group_id, usuario_id, costo_base, costo_especial, limite_mensajes)
      VALUES (
        ${nombre},
        ${whatsapp_group_id || null},
        ${usuario_id}::uuid,
        ${costo_por_foto || 10.0},
        ${costoEspecialFinal},
        ${limite_fotos || null}
      )
      RETURNING
        id,
        nombre,
        whatsapp_group_id,
        usuario_id,
        costo_base       AS costo_por_foto,
        costo_especial,
        limite_mensajes  AS limite_fotos,
        activo,
        created_at,
        updated_at
    `

    notifyBotConfigUpdate()

    return NextResponse.json({ grupo: result[0] }, { status: 201 })
  } catch (error) {
    console.error('[grupos] error al crear:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}