import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { createToken, verifyPassword } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const { email, username, password } = await request.json()
    const identifier = username || email
    
    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Usuario y contraseña son requeridos' },
        { status: 400 }
      )
    }
    
    // Buscar por username o email
    const users = await sql`
      SELECT id, email, username, password_hash, nombre, rol, activo
      FROM usuarios
      WHERE username = ${identifier} OR email = ${identifier}
    `
    
    const user = users[0]
    
    if (!user) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 }
      )
    }
    
    if (!user.activo) {
      return NextResponse.json(
        { error: 'Usuario desactivado' },
        { status: 401 }
      )
    }
    
    const isValidPassword = await verifyPassword(password, user.password_hash)
    
    if (!isValidPassword) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 }
      )
    }
    
    const token = await createToken({
      userId: user.id,
      email: user.email,
      rol: user.rol,
    })
    
    const cookieStore = await cookies()
    cookieStore.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })
    
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
