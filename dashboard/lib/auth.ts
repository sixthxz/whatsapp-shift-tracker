import { cookies } from 'next/headers'
import { sql, type Usuario } from './db'
import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import bcrypt from 'bcryptjs'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'default-secret-change-in-production'
)

export interface AppJWTPayload extends JWTPayload {
  userId: string
  email: string
  rol: 'admin' | 'usuario'
}

export async function createToken(payload: AppJWTPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET)
}

export async function verifyToken(token: string): Promise<AppJWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET)
    return payload as AppJWTPayload
  } catch {
    return null
  }
}

export async function getSession(): Promise<AppJWTPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get('auth-token')?.value

  if (!token) return null

  return verifyToken(token)
}

export async function getCurrentUser(): Promise<Omit<Usuario, 'password_hash'> | null> {
  const session = await getSession()

  if (!session) return null

  const users = await sql`
    SELECT id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
    FROM usuarios
    WHERE id = ${session.userId} AND activo = true
  `

  return users[0] as Omit<Usuario, 'password_hash'> | null
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function requireAuth(allowedRoles?: ('admin' | 'usuario')[]) {
  return async function () {
    const session = await getSession()

    if (!session) {
      return { authorized: false, reason: 'not-authenticated' as const }
    }

    if (allowedRoles && !allowedRoles.includes(session.rol)) {
      return { authorized: false, reason: 'not-authorized' as const }
    }

    return { authorized: true, session }
  }
}
