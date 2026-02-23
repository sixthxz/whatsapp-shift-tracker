import { FolderOpen, Calendar, CheckCircle, DollarSign, TrendingDown, Package } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

function formatMXN(value: number): string {
  return value.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatNum(value: number): string {
  return value.toLocaleString('es-MX')
}

interface ClientStatsCardsProps {
  stats?: {
    totalGrupos: number
    turnosHoy: number
    turnosCerrados: number
    ingresosPeriodo: number
    entregasPeriodo: number
    gastosPeriodo: number
  }
  periodo: string
  onPeriodoChange: (periodo: string) => void
  mobileOnly?: boolean
}

const periodoLabels: Record<string, string> = {
  semana: 'Semana',
  mes: 'Mes',
  año: 'Año',
}

export function ClientStatsCards({ stats, periodo, onPeriodoChange, mobileOnly = false }: ClientStatsCardsProps) {
  if (mobileOnly) {
    return (
      <Select value={periodo} onValueChange={onPeriodoChange}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="semana">Esta Semana</SelectItem>
          <SelectItem value="mes">Este Mes</SelectItem>
          <SelectItem value="año">Este Año</SelectItem>
        </SelectContent>
      </Select>
    )
  }

  const label = periodoLabels[periodo] || 'Semana'

  const desktopCards = [
    {
      title: 'Mis Grupos',
      value: stats?.totalGrupos !== undefined ? formatNum(stats.totalGrupos) : '-',
      icon: FolderOpen,
      description: 'Grupos activos',
      accent: undefined,
    },
    {
      title: `Entregas (${label})`,
      value: stats?.entregasPeriodo !== undefined ? formatNum(stats.entregasPeriodo) : '-',
      icon: Package,
      description: 'Total del período',
      accent: undefined,
    },
    {
      title: `Gastos (${label})`,
      value: stats?.gastosPeriodo !== undefined ? `$${formatMXN(stats.gastosPeriodo)}` : '-',
      icon: TrendingDown,
      description: 'Deducciones acumuladas',
      accent: 'red' as const,
    },
    {
      title: `Ingresos (${label})`,
      value: stats?.ingresosPeriodo !== undefined ? `$${formatMXN(stats.ingresosPeriodo)}` : '-',
      icon: DollarSign,
      description: 'Total calculado',
      accent: 'green' as const,
    },
  ]

  const mobileCards = [
    {
      title: `Gastos (${label})`,
      value: stats?.gastosPeriodo !== undefined ? `$${formatMXN(stats.gastosPeriodo)}` : '-',
      icon: TrendingDown,
      description: 'Deducciones acumuladas',
      accent: 'red' as const,
    },
    {
      title: `Ingresos (${label})`,
      value: stats?.ingresosPeriodo !== undefined ? `$${formatMXN(stats.ingresosPeriodo)}` : '-',
      icon: DollarSign,
      description: 'Total calculado',
      accent: 'green' as const,
    },
  ]

  return (
    <>
      {/* Mobile: Gastos e Ingresos */}
      <div className="lg:hidden grid grid-cols-2 gap-4">
        {mobileCards.map((card) => {
          const iconBg = card.accent === 'red' ? 'bg-red-50' : card.accent === 'green' ? 'bg-green-50' : 'bg-neutral-100'
          const iconColor = card.accent === 'red' ? 'text-red-500' : card.accent === 'green' ? 'text-green-600' : 'text-neutral-600'
          const valueColor = card.accent === 'red' ? 'text-red-600' : card.accent === 'green' ? 'text-green-700' : 'text-neutral-900'
          return (
            <div key={card.title} className="bg-white rounded-lg border border-neutral-200 p-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-neutral-500">{card.title}</p>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconBg}`}>
                    <card.icon className={`w-4 h-4 ${iconColor}`} />
                  </div>
                </div>
                <p className={`text-xl font-semibold ${valueColor}`}>{card.value}</p>
                <p className="text-xs text-neutral-400">{card.description}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Desktop: 4 cards */}
      <div className="hidden lg:block space-y-4">
        <div className="flex justify-end">
          <Select value={periodo} onValueChange={onPeriodoChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semana">Esta Semana</SelectItem>
              <SelectItem value="mes">Este Mes</SelectItem>
              <SelectItem value="año">Este Año</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {desktopCards.map((card) => {
            const iconBg = card.accent === 'red' ? 'bg-red-50' : card.accent === 'green' ? 'bg-green-50' : 'bg-neutral-100'
            const iconColor = card.accent === 'red' ? 'text-red-500' : card.accent === 'green' ? 'text-green-600' : 'text-neutral-600'
            const valueColor = card.accent === 'red' ? 'text-red-600' : card.accent === 'green' ? 'text-green-700' : 'text-neutral-900'
            return (
              <div key={card.title} className="bg-white rounded-lg border border-neutral-200 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-neutral-500">{card.title}</p>
                    <p className={`text-2xl font-semibold mt-1 ${valueColor}`}>{card.value}</p>
                    <p className="text-xs text-neutral-400 mt-1">{card.description}</p>
                  </div>
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBg}`}>
                    <card.icon className={`w-5 h-5 ${iconColor}`} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}