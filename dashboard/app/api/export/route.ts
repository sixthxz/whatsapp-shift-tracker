import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

export async function GET(request: Request) {
  const session = await getSession()
  
  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }
  
  const { searchParams } = new URL(request.url)
  const grupoId = searchParams.get('grupo_id')
  const fechaDesde = searchParams.get('fecha_desde')
  const fechaHasta = searchParams.get('fecha_hasta')
  
  // ✅ FIX: Convertir "all" a null para la query
  const grupoIdFiltro = (grupoId && grupoId !== 'all') ? grupoId : null
  
  // 🔒 VALIDACIÓN DE SEGURIDAD: Si usuario normal filtra por grupo específico,
  // verificar que le pertenezca
  if (session.rol !== 'admin' && grupoIdFiltro) {
    const grupoCheck = await sql`
      SELECT id FROM grupos 
      WHERE id = ${grupoIdFiltro}::uuid 
        AND usuario_id = ${session.userId}
    `
    
    if (grupoCheck.length === 0) {
      return NextResponse.json({ error: 'Acceso denegado a este grupo' }, { status: 403 })
    }
  }
  
  let turnos
  
  if (session.rol === 'admin') {
    // ⚠️ Solo exportar turnos cerrados
    turnos = await sql`
      SELECT 
        t.id,
        t.fecha_inicio as fecha,
        g.nombre as grupo_nombre,
        u.nombre as usuario_nombre,
        t.total_entregas,
        t.ganancia_base,
        t.ajuste_especial,
        t.total_recolecciones,
        t.monto_recolecciones,
        t.total_extras,
        t.total_deducciones,
        t.corte_final,
        t.estado,
        t.cierre_modificado,
        (SELECT COUNT(*) FROM extras WHERE turno_id = t.id) as cantidad_extras,
        (SELECT COUNT(*) FROM deducciones WHERE turno_id = t.id) as cantidad_deducciones
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      LEFT JOIN usuarios u ON g.usuario_id = u.id
      WHERE t.estado = 'cerrado'
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
        AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
        AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
      ORDER BY t.fecha_inicio DESC
    `
  } else {
    turnos = await sql`
      SELECT 
        t.id,
        t.fecha_inicio as fecha,
        g.nombre as grupo_nombre,
        t.total_entregas,
        t.ganancia_base,
        t.ajuste_especial,
        t.total_recolecciones,
        t.monto_recolecciones,
        t.total_extras,
        t.total_deducciones,
        t.corte_final,
        t.estado,
        t.cierre_modificado,
        (SELECT COUNT(*) FROM extras WHERE turno_id = t.id) as cantidad_extras,
        (SELECT COUNT(*) FROM deducciones WHERE turno_id = t.id) as cantidad_deducciones
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      WHERE g.usuario_id = ${session.userId}
        AND t.estado = 'cerrado'
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
        AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
        AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
      ORDER BY t.fecha_inicio DESC
    `
  }
  
  const headers = session.rol === 'admin' 
    ? ['Fecha', 'Grupo', 'Usuario', 'Total Entregas', 'Ganancia Entregas', 'Recolecciones', 'Ganancia Recolecciones', 'Extras', 'Ganancia Extras', 'Deducciones', 'Ganancia Deducciones', 'Corte Final', 'Tipo']
    : ['Fecha', 'Grupo', 'Total Entregas', 'Ganancia Entregas', 'Recolecciones', 'Ganancia Recolecciones', 'Extras', 'Ganancia Extras', 'Deducciones', 'Ganancia Deducciones', 'Corte Final', 'Tipo']
  
  const rows = turnos.map(t => {
    const base = [
      new Date(t.fecha).toLocaleString('es-MX'),
      t.grupo_nombre,
    ]
    
    if (session.rol === 'admin') {
      base.push(t.usuario_nombre || 'Sin asignar')
    }
    
    const gananciaEntregas = parseFloat(t.ganancia_base || 0) + parseFloat(t.ajuste_especial || 0)
    
    base.push(
      t.total_entregas || 0,
      gananciaEntregas.toFixed(2),
      t.total_recolecciones || 0,
      parseFloat(t.monto_recolecciones || 0).toFixed(2),
      t.cantidad_extras || 0,
      parseFloat(t.total_extras || 0).toFixed(2),
      t.cantidad_deducciones || 0,
      parseFloat(t.total_deducciones || 0).toFixed(2),
      parseFloat(t.corte_final || 0).toFixed(2),
      t.cierre_modificado ? 'Reajustado' : 'Normal'
    )
    
    return base.join(',')
  })
  
  const csv = [headers.join(','), ...rows].join('\n')
  
  // ✅ SOLUCIÓN: Crear fecha en hora de México para el nombre del archivo
  const now = new Date()
  const mexicoDate = new Date(now.toLocaleString('en-US', { timeZone: 'America/Mexico_City' }))
  const year = mexicoDate.getFullYear()
  const month = String(mexicoDate.getMonth() + 1).padStart(2, '0')
  const day = String(mexicoDate.getDate()).padStart(2, '0')
  const fechaArchivo = `${year}-${month}-${day}`
  
  // Nombre de archivo mejorado con información adicional
  let filename = `turnos-${fechaArchivo}`
  
  // Agregar grupo si está filtrado (y no es "all")
  if (grupoIdFiltro && turnos.length > 0) {
    const grupoNombre = turnos[0].grupo_nombre.replace(/[^a-z0-9]/gi, '-').toLowerCase()
    filename = `turnos-${grupoNombre}-${fechaArchivo}`
  }
  
  // Agregar rango de fechas si está filtrado
  if (fechaDesde || fechaHasta) {
    const desde = fechaDesde || 'inicio'
    const hasta = fechaHasta || 'hoy'
    filename = `turnos-${desde}-a-${hasta}`
  }
  
  filename += '.csv'
  
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}