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
  const estado = searchParams.get('estado')
  const fechaDesde = searchParams.get('fecha_desde')
  const fechaHasta = searchParams.get('fecha_hasta')
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '10')
  const offset = (page - 1) * limit

  const grupoIdFiltro = grupoId && grupoId !== 'all' ? grupoId : null

  // Si usuario normal intenta filtrar por grupo, verificar que le pertenezca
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

  // Estado: si no se especifica, mostrar cerrados y descartados
  const estadoFiltro = estado ?? null

  if (session.rol === 'admin') {
    const [countResult, turnos] = await Promise.all([
      sql`
        SELECT COUNT(*) as total
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        WHERE (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
          AND (
            ${estadoFiltro}::text IS NULL
            OR t.estado = ${estadoFiltro}::estado_turno
          )
          AND (${estadoFiltro}::text IS NOT NULL OR t.estado IN ('cerrado', 'descartado'))
          AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
          AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
      `,
      sql`
        SELECT
          t.*,
          t.fecha_inicio                                          AS fecha,
          t.total_entregas                                        AS total_fotos,
          (t.total_entregas - t.entregas_especiales)              AS fotos_base,
          t.entregas_especiales                                   AS extras,
          t.total_recolecciones,
          (SELECT COUNT(*) FROM extras     WHERE turno_id = t.id) AS total_extras,
          (SELECT COUNT(*) FROM deducciones WHERE turno_id = t.id) AS total_deducciones,
          t.corte_final                                           AS monto_calculado,
          t.fecha_cierre                                          AS cerrado_en,
          t.cierre_modificado                                     AS fue_modificado,
          g.nombre                                                AS grupo_nombre,
          g.usuario_id,
          u.nombre                                                AS usuario_nombre
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        LEFT JOIN usuarios u ON g.usuario_id = u.id
        WHERE (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
          AND (
            ${estadoFiltro}::text IS NULL
            OR t.estado = ${estadoFiltro}::estado_turno
          )
          AND (${estadoFiltro}::text IS NOT NULL OR t.estado IN ('cerrado', 'descartado'))
          AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
          AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
        ORDER BY t.fecha_inicio DESC, t.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
    ])

    return NextResponse.json({
      turnos,
      pagination: {
        page,
        limit,
        total: parseInt(countResult[0].total),
        totalPages: Math.ceil(parseInt(countResult[0].total) / limit),
      },
    })
  }

  // Usuario normal: siempre filtrado por sus grupos
  const [countResult, turnos] = await Promise.all([
    sql`
      SELECT COUNT(*) as total
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      WHERE g.usuario_id = ${session.userId}
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
        AND (
          ${estadoFiltro}::text IS NULL
          OR t.estado = ${estadoFiltro}::estado_turno
        )
        AND (${estadoFiltro}::text IS NOT NULL OR t.estado IN ('cerrado', 'descartado'))
        AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
        AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
    `,
    sql`
      SELECT
        t.*,
        t.fecha_inicio                                          AS fecha,
        t.total_entregas                                        AS total_fotos,
        (t.total_entregas - t.entregas_especiales)             AS fotos_base,
        t.entregas_especiales                                   AS extras,
        t.total_recolecciones,
        (SELECT COUNT(*) FROM extras      WHERE turno_id = t.id) AS total_extras,
        (SELECT COUNT(*) FROM deducciones WHERE turno_id = t.id) AS total_deducciones,
        t.corte_final                                           AS monto_calculado,
        t.fecha_cierre                                          AS cerrado_en,
        t.cierre_modificado                                     AS fue_modificado,
        g.nombre                                                AS grupo_nombre,
        g.usuario_id
      FROM turnos t
      JOIN grupos g ON t.grupo_id = g.id
      WHERE g.usuario_id = ${session.userId}
        AND (${grupoIdFiltro}::uuid IS NULL OR t.grupo_id = ${grupoIdFiltro}::uuid)
        AND (
          ${estadoFiltro}::text IS NULL
          OR t.estado = ${estadoFiltro}::estado_turno
        )
        AND (${estadoFiltro}::text IS NOT NULL OR t.estado IN ('cerrado', 'descartado'))
        AND (${fechaDesde}::date IS NULL OR DATE(t.fecha_inicio) >= ${fechaDesde}::date)
        AND (${fechaHasta}::date IS NULL OR DATE(t.fecha_inicio) <= ${fechaHasta}::date)
      ORDER BY t.fecha_inicio DESC, t.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `,
  ])

  return NextResponse.json({
    turnos,
    pagination: {
      page,
      limit,
      total: parseInt(countResult[0].total),
      totalPages: Math.ceil(parseInt(countResult[0].total) / limit),
    },
  })
}