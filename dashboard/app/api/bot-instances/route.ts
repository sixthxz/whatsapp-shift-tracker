import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { generateBotToken, hashBotToken } from '@/lib/bot-auth'
import { getBotVersionPolicy, getBotVersionStatus } from '@/lib/bot-version'

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function GET() {
  const session = await getSession()

  if (!session || session.rol !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const botInstances = await sql`
    SELECT
      bi.id,
      bi.usuario_id,
      bi.nombre,
      bi.activo,
      bi.last_seen_at,
      bi.last_ip,
      bi.version,
      bi.lease_owner_label,
      bi.lease_expires_at,
      bi.created_at,
      bi.updated_at,
      u.nombre AS usuario_nombre,
      u.email AS usuario_email,
      u.activo AS usuario_activo
    FROM bot_instances bi
    JOIN usuarios u ON bi.usuario_id = u.id
    ORDER BY bi.created_at DESC
  `

  const versionPolicy = getBotVersionPolicy()
  const enrichedBotInstances = botInstances.map((botInstance: any) => ({
    ...botInstance,
    version_status: getBotVersionStatus(botInstance.version, versionPolicy),
  }))

  return NextResponse.json({ botInstances: enrichedBotInstances, versionPolicy })
}

export async function POST(request: Request) {
  const session = await getSession()

  if (!session || session.rol !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const { usuario_id, nombre } = await request.json()

    if (!usuario_id || !isUuid(usuario_id)) {
      return NextResponse.json({ error: 'ID de usuario invalido' }, { status: 400 })
    }

    const usuarios = await sql`
      SELECT id
      FROM usuarios
      WHERE id = ${usuario_id}::uuid
      LIMIT 1
    `

    if (usuarios.length === 0) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }

    const token = generateBotToken()
    const tokenHash = hashBotToken(token)
    const result = await sql`
      INSERT INTO bot_instances (usuario_id, nombre, token_hash)
      VALUES (${usuario_id}::uuid, ${nombre || 'Bot principal'}, ${tokenHash})
      RETURNING id, usuario_id, nombre, activo, last_seen_at, last_ip, version, created_at, updated_at
    `

    return NextResponse.json({ botInstance: result[0], token }, { status: 201 })
  } catch (error: any) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Token duplicado, intenta de nuevo' }, { status: 409 })
    }

    console.error('[bot-instances] create error:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
