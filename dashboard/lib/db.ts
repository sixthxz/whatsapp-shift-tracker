import { neon } from '@neondatabase/serverless'

export const sql = neon(process.env.DATABASE_URL!)

// ============================================
// TIPOS BASADOS EN EL SCHEMA REAL DE LA BD
// Verificado contra information_schema.columns
// ============================================

export interface Usuario {
  id: string           // uuid
  nombre: string
  username: string | null  // agregado en migración posterior al schema inicial
  email: string
  password_hash: string
  telefono_reporte: string | null
  activo: boolean
  rol: 'admin' | 'usuario'
  created_at: Date
  updated_at: Date
}

export interface Grupo {
  id: string           // uuid
  usuario_id: string   // uuid
  bot_instance_id: string | null
  whatsapp_group_id: string
  nombre: string
  costo_base: number
  costo_especial: number
  limite_mensajes: number | null
  activo: boolean
  created_at: Date
  updated_at: Date
}

export interface BotInstance {
  id: string
  usuario_id: string
  nombre: string
  activo: boolean
  last_seen_at: Date | null
  last_ip: string | null
  version: string | null
  created_at: Date
  updated_at: Date
}

export interface Turno {
  id: string           
  grupo_id: string     
  fecha_inicio: Date
  fecha_cierre: Date | null
  total_entregas: number
  entregas_especiales: number
  ganancia_base: number
  ajuste_especial: number
  total_recolecciones: number  // conteo de recolecciones
  monto_recolecciones: number  // monto total en pesos
  // Calculado automáticamente por trigger actualizar_corte_final:
  // corte_inicial = ganancia_base + ajuste_especial + monto_recolecciones
  corte_inicial: number
  total_deducciones: number    // monto total en pesos (no conteo)
  total_extras: number         // monto total en pesos (no conteo)
  // Calculado automáticamente por trigger actualizar_corte_final via calcular_monto_turno:
  // corte_final = ganancia_base + ajuste_especial + monto_recolecciones - total_deducciones + total_extras
  corte_final: number
  cierre_modificado: boolean
  estado: 'en_proceso' | 'cerrado' | 'cancelado' | 'descartado'
  notas: string | null
  created_at: Date
  updated_at: Date
}

export interface Recoleccion {
  id: string          
  turno_id: string    
  monto: number
  cantidad: number
  mensaje_id: string | null
  timestamp: Date
  created_at: Date
}

export interface Deduccion {
  id: string           
  turno_id: string    
  monto: number
  contexto: string
  mensaje_id: string | null
  timestamp: Date
  created_at: Date
}

export interface Extra {
  id: string          
  turno_id: string    
  monto: number
  contexto: string
  mensaje_id: string | null
  timestamp: Date
  created_at: Date
}

// ============================================
// TIPOS EXTENDIDOS PARA JOINS Y VISTAS
// ============================================

export interface GrupoConUsuario extends Grupo {
  usuario_nombre: string
  usuario_email: string
}

export interface TurnoParaAPI {
  id: string
  grupo_id: string
  fecha_inicio: Date
  fecha_cierre: Date | null
  total_entregas: number
  entregas_especiales: number
  ganancia_base: number
  ajuste_especial: number
  total_recolecciones: number
  monto_recolecciones: number
  corte_inicial: number        // calculado por trigger en BD
  total_deducciones: number    // monto en pesos
  total_extras: number         // monto en pesos
  corte_final: number          // calculado por trigger en BD
  cierre_modificado: boolean
  estado: 'en_proceso' | 'cerrado' | 'cancelado' | 'descartado'
  notas: string | null
  created_at: Date
  updated_at: Date
  // Aliases para compatibilidad con el dashboard
  fecha: string                // DATE(fecha_inicio)
  total_fotos: number          // = total_entregas
  fotos_base: number           // = total_entregas - entregas_especiales
  extras: number               // = entregas_especiales
  monto_calculado: number      // = corte_final
  cerrado_en: Date | null      // = fecha_cierre
  fue_modificado: boolean      // = cierre_modificado
}

export interface TurnoConGrupo extends TurnoParaAPI {
  grupo_nombre: string
  usuario_id: string
  usuario_nombre?: string
  costo_por_foto: number       // = costo_base del grupo
  costo_especial: number       // = costo_especial del grupo
}

export interface TurnoDetalle extends TurnoConGrupo {
  recolecciones: Recoleccion[]
  deducciones: Deduccion[]
  extras_detalle: Extra[]
}

// ============================================
// TIPOS PARA ESTADÍSTICAS
// ============================================

export interface StatsUsuario {
  id: string
  nombre: string
  email: string
  total_grupos: number
  total_turnos: number
  total_ingresos: number
}
