'use client'

import { useState } from 'react'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TrendingUp, BarChart3 } from 'lucide-react'

interface IncomeChartProps {
  data?: {
    fecha: string
    ingresos: number
    turnos: number
  }[]
  periodo: string
  onPeriodoChange: (periodo: string) => void
  grupos?: Array<{ id: string; nombre: string }>
  selectedGrupo?: string
  onGrupoChange?: (grupoId: string) => void
}

export function IncomeChart({ 
  data, 
  periodo, 
  onPeriodoChange,
  grupos = [],
  selectedGrupo = '',
  onGrupoChange
}: IncomeChartProps) {
  const [chartType, setChartType] = useState<'line' | 'bar'>('line')

  const periodoLabels: Record<string, string> = {
    '7': 'Últimos 7 días',
    '30': 'Últimos 30 días',
    '90': 'Últimos 90 días'
  }

  // Formatear datos para el gráfico
  const chartData = (data ?? [])
  .map(item => {
    if (!item.fecha) return null

    const [year, month, day] = item.fecha.split('-').map(Number)

    return {
      fecha: new Date(year, month - 1, day).toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short'
      }),
      ingresos: Number(item.ingresos),
      turnos: item.turnos
    }
  })
  .filter(
    (item): item is { fecha: string; ingresos: number; turnos: number } =>
      item !== null
  )

  const totalIngresos = chartData.reduce((acc, item) => acc + item.ingresos, 0)
  const promedioDiario = chartData.length > 0 ? totalIngresos / chartData.length : 0

  // Nombre del grupo seleccionado o "Todos"
  const grupoNombre = selectedGrupo && selectedGrupo !== 'all' 
    ? grupos.find(g => g.id === selectedGrupo)?.nombre || 'Todos los grupos'
    : 'Todos los grupos'

  return (
    <div className="bg-white rounded-lg border border-neutral-200 p-4 sm:p-6">
      {/* Header con título, info y botón de gráfica */}
      <div className="mb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 flex-shrink-0" />
              <span>Flujo de Ingresos</span>
            </h3>
            <p className="text-sm text-neutral-500 mt-1 truncate">
              {grupoNombre} · {periodoLabels[periodo] || 'Últimos 7 días'}
            </p>
          </div>
          
          {/* Botón toggle gráfica - visible en todas las pantallas */}
          <button
            onClick={() => setChartType(chartType === 'line' ? 'bar' : 'line')}
            className="p-2 rounded-md hover:bg-neutral-100 transition-colors flex-shrink-0"
            title={chartType === 'line' ? 'Cambiar a barras' : 'Cambiar a línea'}
          >
            <BarChart3 className="w-5 h-5 text-neutral-600" />
          </button>
        </div>
      </div>

      {/* Controles - Grid en móvil, solo los 2 selectores */}
      <div className="grid grid-cols-2 gap-2 mb-6">
        {/* Selector de Grupo */}
        {onGrupoChange && grupos.length > 0 && (
          <Select value={selectedGrupo || 'all'} onValueChange={onGrupoChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Grupo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los grupos</SelectItem>
              {grupos.map((grupo) => (
                <SelectItem key={grupo.id} value={grupo.id}>
                  {grupo.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Selector de Periodo */}
        <Select value={periodo} onValueChange={onPeriodoChange}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 días</SelectItem>
            <SelectItem value="30">Últimos 30 días</SelectItem>
            <SelectItem value="90">Últimos 90 días</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Estadísticas rápidas */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-neutral-50 rounded-lg p-4">
          <p className="text-xs text-neutral-500">Total Ingresos</p>
          <p className="text-lg sm:text-xl font-bold text-neutral-900">${totalIngresos.toFixed(2)}</p>
        </div>
        <div className="bg-neutral-50 rounded-lg p-4">
          <p className="text-xs text-neutral-500">Promedio Diario</p>
          <p className="text-lg sm:text-xl font-bold text-neutral-900">${promedioDiario.toFixed(2)}</p>
        </div>
      </div>

      {/* Gráfico */}
      <div className="w-full h-[300px]">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'line' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="fecha" 
                  tick={{ fontSize: 12 }}
                  stroke="#a3a3a3"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  stroke="#a3a3a3"
                  tickFormatter={(value) => `$${value}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e5e5',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                  formatter={(value: any) => [`$${parseFloat(value).toFixed(2)}`, 'Ingresos']}
                />
                <Line 
                  type="monotone" 
                  dataKey="ingresos" 
                  stroke="#22c55e" 
                  strokeWidth={3}
                  dot={{ fill: '#22c55e', r: 4 }}
                  activeDot={{ r: 6 }}
                  name="Ingresos"
                />
              </LineChart>
            ) : (
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="fecha" 
                  tick={{ fontSize: 12 }}
                  stroke="#a3a3a3"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  stroke="#a3a3a3"
                  tickFormatter={(value) => `$${value}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e5e5',
                    borderRadius: '8px',
                    fontSize: '14px'
                  }}
                  formatter={(value: any) => [`$${parseFloat(value).toFixed(2)}`, 'Ingresos']}
                />
                <Bar 
                  dataKey="ingresos" 
                  fill="#22c55e" 
                  radius={[8, 8, 0, 0]}
                  name="Ingresos"
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        ) : (
          <div className="flex items-center justify-center h-full text-neutral-500 text-sm">
            No hay datos disponibles para este período
          </div>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-neutral-200">
        <p className="text-xs text-neutral-500">
          💡 <strong>Tip:</strong> Los períodos con mayores ingresos indican cuándo es mejor momento para ahorrar.
          Los días bajos te ayudan a planificar gastos con anticipación.
        </p>
      </div>
    </div>
  )
}