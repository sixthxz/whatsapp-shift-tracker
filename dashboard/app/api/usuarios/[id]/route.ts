import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession, hashPassword } from '@/lib/auth'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  
  if (!session || session.rol !== 'admin') {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  const { id } = await params
  
  const usuarios = await sql`
    SELECT id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
    FROM usuarios
    WHERE id = ${id}::uuid
  `
  
  if (usuarios.length === 0) {
    return NextResponse.json(
      { error: 'Usuario no encontrado' },
      { status: 404 }
    )
  }
  
  return NextResponse.json({ usuario: usuarios[0] })
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  
  if (!session || session.rol !== 'admin') {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  const { id } = await params
  
  try {
    const { username, email, password, nombre, rol, activo, telefono_reporte } = await request.json()
    
    // Build dynamic update
    let updateQuery
    
    if (password) {
      const passwordHash = await hashPassword(password)
      updateQuery = await sql`
        UPDATE usuarios
        SET 
          username = ${username || null},
          email = COALESCE(${email}, email),
          password_hash = ${passwordHash},
          nombre = COALESCE(${nombre}, nombre),
          telefono_reporte = ${telefono_reporte},
          rol = COALESCE(${rol}, rol),
          activo = COALESCE(${activo}, activo),
          updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
      `
    } else {
      updateQuery = await sql`
        UPDATE usuarios
        SET 
          username = ${username || null},
          email = COALESCE(${email}, email),
          nombre = COALESCE(${nombre}, nombre),
          telefono_reporte = ${telefono_reporte},
          rol = COALESCE(${rol}, rol),
          activo = COALESCE(${activo}, activo),
          updated_at = NOW()
        WHERE id = ${id}::uuid
        RETURNING id, username, email, nombre, telefono_reporte, rol, activo, created_at, updated_at
      `
    }
    
    if (updateQuery.length === 0) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({ usuario: updateQuery[0] })
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  
  if (!session || session.rol !== 'admin') {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  const { id } = await params
  
  // Prevent deleting yourself
  if (id === session.userId) {
    return NextResponse.json(
      { error: 'No puedes eliminar tu propia cuenta' },
      { status: 400 }
    )
  }
  
  const result = await sql`
    DELETE FROM usuarios
    WHERE id = ${id}::uuid
    RETURNING id
  `
  
  if (result.length === 0) {
    return NextResponse.json(
      { error: 'Usuario no encontrado' },
      { status: 404 }
    )
  }
  
  return NextResponse.json({ success: true })
}