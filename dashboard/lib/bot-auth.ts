import { createHash, randomBytes } from 'crypto'
import { sql } from './db'

export interface AuthenticatedBot {
  id: string
  usuario_id: string
  nombre: string
  activo: boolean
  usuario_activo: boolean
  telefono_reporte: string | null
}

export type BotAuthResult =
  | { ok: true; bot: AuthenticatedBot; legacy: false }
  | { ok: true; legacy: true }
  | { ok: false; status: 401 | 403 | 409; error: string }

export function generateBotToken(): string {
  return `sixbot_${randomBytes(32).toString('base64url')}`
}

export function hashBotToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function getRequestToken(request: Request): string | null {
  const headerToken = request.headers.get('x-bot-token')
  if (headerToken) return headerToken.trim()

  const authorization = request.headers.get('authorization')
  if (authorization?.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim()
  }

  return null
}

function getRequestIp(request: Request): string | null {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) return forwardedFor.split(',')[0]?.trim() || null

  return request.headers.get('x-real-ip')
}

function getDeviceId(request: Request): string | null {
  const deviceId = request.headers.get('x-bot-device-id')?.trim()
  return deviceId || null
}

function getDeviceLabel(request: Request): string | null {
  const label = request.headers.get('x-bot-device-label')?.trim()
  return label?.slice(0, 150) || null
}

function authenticateLegacyBot(request: Request): BotAuthResult | null {
  if (process.env.ALLOW_LEGACY_BOT_API_KEY !== 'true') return null

  const apiKey = request.headers.get('x-api-key')
  const expectedKey = process.env.BOT_API_KEY

  if (expectedKey && apiKey === expectedKey) {
    return { ok: true, legacy: true }
  }

  return null
}

export async function authenticateBotRequest(request: Request): Promise<BotAuthResult> {
  const token = getRequestToken(request)

  if (!token) {
    const legacy = authenticateLegacyBot(request)
    if (legacy) return legacy

    return { ok: false, status: 401, error: 'Token de bot requerido' }
  }

  const tokenHash = hashBotToken(token)
  const bots = await sql`
    SELECT
      bi.id,
      bi.usuario_id,
      bi.nombre,
      bi.activo,
      u.activo AS usuario_activo,
      u.telefono_reporte
    FROM bot_instances bi
    JOIN usuarios u ON bi.usuario_id = u.id
    WHERE bi.token_hash = ${tokenHash}
    LIMIT 1
  `

  const bot = bots[0] as AuthenticatedBot | undefined

  if (!bot) {
    return { ok: false, status: 401, error: 'Token de bot invalido' }
  }

  if (!bot.activo) {
    return { ok: false, status: 403, error: 'Bot desactivado' }
  }

  if (!bot.usuario_activo) {
    return { ok: false, status: 403, error: 'Usuario desactivado' }
  }

  const version = request.headers.get('x-bot-version')
  const ip = getRequestIp(request)
  const deviceId = getDeviceId(request)
  const deviceLabel = getDeviceLabel(request)
  const leaseSeconds = Number(process.env.BOT_LEASE_SECONDS || 90)

  if (!deviceId) {
    return { ok: false, status: 409, error: 'Device ID de bot requerido' }
  }

  const lease = await sql`
    UPDATE bot_instances
    SET
      last_seen_at = NOW(),
      last_ip = ${ip},
      version = ${version},
      lease_owner = ${deviceId},
      lease_owner_label = ${deviceLabel},
      lease_expires_at = NOW() + (${leaseSeconds} * INTERVAL '1 second')
    WHERE id = ${bot.id}
      AND (
        lease_owner IS NULL
        OR lease_owner = ${deviceId}
        OR lease_expires_at IS NULL
        OR lease_expires_at < NOW()
      )
    RETURNING lease_owner, lease_owner_label, lease_expires_at
  `

  if (lease.length === 0) {
    const currentLease = await sql`
      SELECT lease_owner_label, lease_expires_at
      FROM bot_instances
      WHERE id = ${bot.id}
      LIMIT 1
    `
    const label = currentLease[0]?.lease_owner_label || 'otro runner'
    const expiresAt = currentLease[0]?.lease_expires_at
      ? new Date(currentLease[0].lease_expires_at).toISOString()
      : 'desconocido'

    return {
      ok: false,
      status: 409,
      error: `Este bot ya esta activo en ${label}. Lease expira en ${expiresAt}`,
    }
  }

  return { ok: true, bot, legacy: false }
}
