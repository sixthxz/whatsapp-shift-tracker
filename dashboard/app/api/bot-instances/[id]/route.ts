import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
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

  if (!isUuid(id)) {
    return NextResponse.json({ error: 'ID de bot invalido' }, { status: 400 })
  }

  try {
    const { nombre, usuario_id, activo } = await request.json()

    if (usuario_id && !isUuid(usuario_id)) {
      return NextResponse.json({ error: 'ID de usuario invalido' }, { status: 400 })
    }

    const usuarioId = usuario_id || null
    const activoValue = typeof activo === 'boolean' ? activo : null

    const result = await sql`
      UPDATE bot_instances
      SET
        nombre = COALESCE(${nombre}, nombre),
        usuario_id = COALESCE(${usuarioId}::uuid, usuario_id),
        activo = COALESCE(${activoValue}, activo),
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING id, usuario_id, nombre, activo, last_seen_at, last_ip, version, lease_owner_label, lease_expires_at, created_at, updated_at
    `

    if (result.length === 0) {
      return NextResponse.json({ error: 'Bot no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ botInstance: result[0] })
  } catch (error) {
    console.error('[bot-instances] update error:', error)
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

  if (!isUuid(id)) {
    return NextResponse.json({ error: 'ID de bot invalido' }, { status: 400 })
  }

  const result = await sql`
    DELETE FROM bot_instances
    WHERE id = ${id}::uuid
    RETURNING id
  `

  if (result.length === 0) {
    return NextResponse.json({ error: 'Bot no encontrado' }, { status: 404 })
  }

  return NextResponse.json({ success: true })
}
