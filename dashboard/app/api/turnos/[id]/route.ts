import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession()
  
  if (!session) {
    return NextResponse.json(
      { error: 'No autorizado' },
      { status: 403 }
    )
  }
  
  const { id } = await params
  
  let turnoQuery
  
  if (session.rol === 'admin') {
    turnoQuery = await sql`
      SELECT 
        t.*,
        DATE(t.fecha_inicio) as fecha,
        t.total_entregas as total_fotos,
        (t.total_entregas - t.entregas_especiales) as fotos_base,
        t.entregas_especiales as extras,
        t.corte_final as monto_calculado,
        t.fecha_cierre as cerrado_en,
        t.cierre_modificado as fue_modificado,
        g.nombre as grupo_nombre,
        g.costo_base as costo_por_foto,
        g.costo_especial,
        g.limite_mensajes as limite_fotos,
        g.usuario_id,
        u.nombre as usuario_nombre,
        u.email as usuario_email
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      LEFT JOIN usuarios u ON g.usuario_id = u.id
      WHERE t.id = ${id}
    `
  } else {
    turnoQuery = await sql`
      SELECT 
        t.*,
        DATE(t.fecha_inicio) as fecha,
        t.total_entregas as total_fotos,
        (t.total_entregas - t.entregas_especiales) as fotos_base,
        t.entregas_especiales as extras,
        t.corte_final as monto_calculado,
        t.fecha_cierre as cerrado_en,
        t.cierre_modificado as fue_modificado,
        g.nombre as grupo_nombre,
        g.costo_base as costo_por_foto,
        g.costo_especial,
        g.limite_mensajes as limite_fotos,
        g.usuario_id
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      WHERE t.id = ${id} AND g.usuario_id = ${session.userId}
    `
  }
  
  if (turnoQuery.length === 0) {
    return NextResponse.json(
      { error: 'Turno no encontrado' },
      { status: 404 }
    )
  }
  
  const turno = turnoQuery[0]
  
  const [recolecciones, deducciones, extras] = await Promise.all([
    sql`
      SELECT * FROM recolecciones
      WHERE turno_id = ${id}
      ORDER BY timestamp ASC
    `,
    sql`
      SELECT * FROM deducciones
      WHERE turno_id = ${id}
      ORDER BY timestamp ASC
    `,
    sql`
      SELECT * FROM extras
      WHERE turno_id = ${id}
      ORDER BY timestamp ASC
    `,
  ])
  
  return NextResponse.json({
    turno: {
      ...turno,
      recolecciones,
      deducciones,
      extras_detalle: extras,
    },
  })
}