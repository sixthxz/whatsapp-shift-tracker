import { NextResponse } from 'next/server'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

export async function GET(request: Request) {
  const session = await getSession()

  if (!session) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const periodo = searchParams.get('periodo') || 'semana'

  if (!['semana', 'mes', 'año'].includes(periodo)) {
    return NextResponse.json({ error: 'Período inválido' }, { status: 400 })
  }

  const intervaloMap: Record<string, string> = {
    semana: 'week',
    mes: 'month',
    año: 'year',
  }
  const intervalo = intervaloMap[periodo]

  if (session.rol === 'admin') {
    const [totalUsuarios, totalGrupos, turnosHoy, periodStats] =
      await Promise.all([
        sql`SELECT COUNT(*) AS count FROM usuarios WHERE activo = true`,
        sql`SELECT COUNT(*) AS count FROM grupos WHERE activo = true`,
        sql`SELECT COUNT(*) AS count FROM turnos WHERE DATE(fecha_inicio) = CURRENT_DATE`,
        // Mismos campos que usuario pero sobre TODOS los grupos
        sql`
          SELECT
            COALESCE(SUM(corte_final), 0)       AS ingresos_periodo,
            COALESCE(SUM(total_entregas), 0)    AS entregas_periodo,
            COALESCE(SUM(total_deducciones), 0) AS gastos_periodo,
            COUNT(*)                            AS turnos_periodo
          FROM turnos
          WHERE estado = 'cerrado'
            AND DATE_TRUNC(${intervalo}, fecha_cierre) = DATE_TRUNC(${intervalo}, CURRENT_DATE)
        `,
      ])

    const [recentTurnos, statsPorUsuario] = await Promise.all([
      sql`
        SELECT
          t.id,
          t.fecha_inicio        AS fecha,
          t.total_entregas      AS total_fotos,
          t.corte_final         AS monto_calculado,
          t.estado,
          t.cierre_modificado   AS fue_modificado,
          g.nombre              AS grupo_nombre,
          u.nombre              AS usuario_nombre
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        LEFT JOIN usuarios u ON g.usuario_id = u.id
        WHERE t.estado IN ('cerrado', 'descartado')
        ORDER BY t.updated_at DESC
        LIMIT 10
      `,
      sql`
        SELECT
          u.id,
          u.nombre,
          u.email,
          COUNT(DISTINCT g.id) AS total_grupos,
          COALESCE(SUM(
            CASE
              WHEN t.estado = 'cerrado'
                AND DATE_TRUNC(${intervalo}, t.fecha_cierre) = DATE_TRUNC(${intervalo}, CURRENT_DATE)
              THEN t.total_entregas ELSE 0
            END
          ), 0) AS entregas_periodo,
          COALESCE(SUM(
            CASE
              WHEN t.estado = 'cerrado'
                AND DATE_TRUNC(${intervalo}, t.fecha_cierre) = DATE_TRUNC(${intervalo}, CURRENT_DATE)
              THEN t.corte_final ELSE 0
            END
          ), 0) AS ingresos_periodo
        FROM usuarios u
        LEFT JOIN grupos g ON g.usuario_id = u.id AND g.activo = true
        LEFT JOIN turnos t ON t.grupo_id = g.id
        WHERE u.rol = 'usuario' AND u.activo = true
        GROUP BY u.id, u.nombre, u.email
        ORDER BY ingresos_periodo DESC
      `,
    ])

    return NextResponse.json({
      stats: {
        // Para stats-cards.tsx en /admin
        totalUsuarios: parseInt(totalUsuarios[0].count),
        totalGrupos: parseInt(totalGrupos[0].count),
        turnosHoy: parseInt(turnosHoy[0].count),
        turnosPeriodo: parseInt(periodStats[0].turnos_periodo),
        // Para client-stats-cards.tsx en /dashboard (mismo shape que usuario)
        entregasPeriodo: parseInt(periodStats[0].entregas_periodo),
        gastosPeriodo: parseFloat(periodStats[0].gastos_periodo),
        ingresosPeriodo: parseFloat(periodStats[0].ingresos_periodo),
      },
      recentTurnos,
      statsPorUsuario,
    })
  }

  // --- Usuario normal ---
  const [totalGrupos, turnosHoy, turnosCerrados, periodStats, recentTurnos] =
    await Promise.all([
      sql`
        SELECT COUNT(*) AS count
        FROM grupos
        WHERE usuario_id = ${session.userId} AND activo = true
      `,
      sql`
        SELECT COUNT(*) AS count
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        WHERE g.usuario_id = ${session.userId}
          AND DATE(t.fecha_inicio) = CURRENT_DATE
      `,
      sql`
        SELECT COUNT(*) AS count
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        WHERE g.usuario_id = ${session.userId}
          AND t.estado = 'cerrado'
      `,
      sql`
        SELECT
          COALESCE(SUM(t.corte_final), 0)        AS ingresos_periodo,
          COALESCE(SUM(t.total_entregas), 0)     AS entregas_periodo,
          COALESCE(SUM(t.total_deducciones), 0)  AS gastos_periodo
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        WHERE g.usuario_id = ${session.userId}
          AND t.estado = 'cerrado'
          AND DATE_TRUNC(${intervalo}, t.fecha_cierre) = DATE_TRUNC(${intervalo}, CURRENT_DATE)
      `,
      sql`
        SELECT
          t.id,
          t.fecha_inicio       AS fecha,
          t.total_entregas     AS total_fotos,
          t.corte_final        AS monto_calculado,
          t.estado,
          t.cierre_modificado  AS fue_modificado,
          g.nombre             AS grupo_nombre
        FROM turnos t
        JOIN grupos g ON t.grupo_id = g.id
        WHERE g.usuario_id = ${session.userId}
          AND t.estado IN ('cerrado', 'descartado')
        ORDER BY t.updated_at DESC
        LIMIT 10
      `,
    ])

  return NextResponse.json({
    stats: {
      totalGrupos: parseInt(totalGrupos[0].count),
      turnosHoy: parseInt(turnosHoy[0].count),
      turnosCerrados: parseInt(turnosCerrados[0].count),
      ingresosPeriodo: parseFloat(periodStats[0].ingresos_periodo),
      entregasPeriodo: parseInt(periodStats[0].entregas_periodo),
      gastosPeriodo: parseFloat(periodStats[0].gastos_periodo),
    },
    recentTurnos,
  })
}