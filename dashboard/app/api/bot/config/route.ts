import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'

/**
 * Endpoint para que el bot de WhatsApp obtenga la configuración de grupos
 * No requiere autenticación compleja, usa un API key simple
 */
export async function GET(request: Request) {
  try {
    // Validar API key simple (opcional pero recomendado)
    const apiKey = request.headers.get('x-api-key')
    const expectedKey = process.env.BOT_API_KEY || 'default-bot-key-change-me'
    
    if (apiKey !== expectedKey) {
      return NextResponse.json({ error: 'API key inválida' }, { status: 401 })
    }
    
    const grupos = await sql`
      SELECT 
        g.id,
        g.nombre,
        g.whatsapp_group_id,
        g.costo_base,
        g.costo_especial,
        g.limite_mensajes,
        g.activo,
        u.telefono_reporte
      FROM grupos g
      LEFT JOIN usuarios u ON g.usuario_id = u.id
      WHERE g.activo = true
    `
    
    // Transform to bot format
    const config: Record<string, any> = {}
    
    for (const grupo of grupos) {
      if (grupo.whatsapp_group_id) {
        config[grupo.whatsapp_group_id] = {
          nombre: grupo.nombre,
          reportPhone: grupo.telefono_reporte || '0000000000',
          costoBase: Number(grupo.costo_base),
          costoEspecial: Number(grupo.costo_especial),
          limiteMensajes: grupo.limite_mensajes || 250
        }
      }
    }
    
    return NextResponse.json({
      success: true,
      grupos: config,
      timestamp: new Date().toISOString()
    })
    
  } catch (error) {
    console.error('Error getting bot config:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

/**
 * Endpoint para actualizar un solo grupo (opcional)
 * Útil si el bot necesita activar/desactivar grupos
 */
export async function POST(request: Request) {
  try {
    const apiKey = request.headers.get('x-api-key')
    const expectedKey = process.env.BOT_API_KEY || 'default-bot-key-change-me'
    
    if (apiKey !== expectedKey) {
      return NextResponse.json({ error: 'API key inválida' }, { status: 401 })
    }
    
    const { whatsapp_group_id, activo } = await request.json()
    
    if (!whatsapp_group_id) {
      return NextResponse.json({ error: 'whatsapp_group_id es requerido' }, { status: 400 })
    }
    
    // Actualizar estado del grupo
    const result = await sql`
      UPDATE grupos
      SET activo = ${activo !== undefined ? activo : true},
          updated_at = NOW()
      WHERE whatsapp_group_id = ${whatsapp_group_id}
      RETURNING id, nombre, activo
    `
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Grupo no encontrado' }, { status: 404 })
    }
    
    return NextResponse.json({ success: true, grupo: result[0] })
    
  } catch (error) {
    console.error('Error updating group:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}