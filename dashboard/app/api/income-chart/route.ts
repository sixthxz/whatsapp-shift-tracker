import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

export async function GET(request: Request) {
  const session = await getSession()
  
  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }
  
  const { searchParams } = new URL(request.url)
  const dias = parseInt(searchParams.get('dias') || '7')
  const grupoId = searchParams.get('grupo_id')
  
  if (![7, 30, 90].includes(dias)) {
    return NextResponse.json({ error: 'Días debe ser 7, 30 o 90' }, { status: 400 })
  }
  
  // Convertir "all" a null para la query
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
  
  let chartData
  
  if (session.rol === 'admin') {
    chartData = await sql`
      WITH fecha_serie AS (
        SELECT generate_series(
          DATE(NOW() AT TIME ZONE 'America/Mexico_City') - INTERVAL '1 day' * ${dias - 1},
          DATE(NOW() AT TIME ZONE 'America/Mexico_City'),
          INTERVAL '1 day'
        )::date AS fecha
      )
      SELECT 
        fs.fecha::text AS fecha,
        COALESCE(SUM(t.corte_final), 0) AS ingresos,
        COUNT(CASE WHEN t.id IS NOT NULL THEN 1 END) AS turnos
      FROM fecha_serie fs
      LEFT JOIN turnos t 
        ON DATE(t.fecha_cierre AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City') = fs.fecha 
        AND t.estado = 'cerrado'
        AND t.fecha_cierre IS NOT NULL
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
      GROUP BY fs.fecha
      ORDER BY fs.fecha ASC
    `
  } else {
    chartData = await sql`
      WITH fecha_serie AS (
        SELECT generate_series(
          DATE(NOW() AT TIME ZONE 'America/Mexico_City') - INTERVAL '1 day' * ${dias - 1},
          DATE(NOW() AT TIME ZONE 'America/Mexico_City'),
          INTERVAL '1 day'
        )::date AS fecha
      )
      SELECT 
        fs.fecha::text AS fecha,
        COALESCE(SUM(t.corte_final), 0) AS ingresos,
        COUNT(CASE WHEN t.id IS NOT NULL THEN 1 END) AS turnos
      FROM fecha_serie fs
      LEFT JOIN turnos t 
        ON DATE(t.fecha_cierre AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City') = fs.fecha 
        AND t.estado = 'cerrado'
        AND t.fecha_cierre IS NOT NULL
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
      LEFT JOIN grupos g ON t.grupo_id = g.id
      WHERE g.usuario_id = ${session.userId} OR g.usuario_id IS NULL
      GROUP BY fs.fecha
      ORDER BY fs.fecha ASC
    `
  }
  
  return NextResponse.json({ data: chartData, periodo: dias })
}