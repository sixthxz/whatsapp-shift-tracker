import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession, hashPassword } from '@/lib/auth'

export async function GET() {
  const session = await getSession()
  
  if (!session || session.rol !== 'admin') {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  const usuarios = await sql`
    SELECT id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
    FROM usuarios
    ORDER BY created_at DESC
  `
  
  return NextResponse.json({ usuarios })
}

export async function POST(request: Request) {
  const session = await getSession()
  
  if (!session || session.rol !== 'admin') {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  try {
    const { username, email, password, nombre, rol, telefono_reporte } = await request.json()
    
    if (!email || !password || !nombre) {
      return NextResponse.json(
        { error: 'Email, contraseña y nombre son requeridos' },
        { status: 400 }
      )
    }
    
    const passwordHash = await hashPassword(password)
    
    const result = await sql`
      INSERT INTO usuarios (username, email, password_hash, nombre, rol, telefono_reporte)
      VALUES (${username || null}, ${email}, ${passwordHash}, ${nombre}, ${rol || 'usuario'}, ${telefono_reporte || null})
      RETURNING id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
    `
    
    return NextResponse.json({ usuario: result[0] }, { status: 201 })
  } catch (error: any) {
    if (error.code === '23505') {
      // Verificar si es email o username duplicado
      if (error.detail?.includes('email')) {
        return NextResponse.json(
          { error: 'El email ya está registrado' },
          { status: 400 }
        )
      } else if (error.detail?.includes('username')) {
        return NextResponse.json(
          { error: 'El nombre de usuario ya está en uso' },
          { status: 400 }
        )
      }
      return NextResponse.json(
        { error: 'Ya existe un usuario con esos datos' },
        { status: 400 }
      )
    }
    console.error('Create user error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}