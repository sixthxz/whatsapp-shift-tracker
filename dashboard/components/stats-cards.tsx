import { Users, FolderOpen, Package, DollarSign } from 'lucide-react'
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

interface StatsCardsProps {
  stats?: {
    totalUsuarios: number
    totalGrupos: number
    entregasPeriodo: number
    ingresosPeriodo: number
  }
  periodo: string
  onPeriodoChange: (periodo: string) => void
}

const periodoLabels: Record<string, string> = {
  semana: 'Semana',
  mes: 'Mes',
  año: 'Año',
}

export function StatsCards({ stats, periodo, onPeriodoChange }: StatsCardsProps) {
  const label = periodoLabels[periodo] || 'Semana'

  const cards = [
    {
      title: 'Usuarios Activos',
      value: stats?.totalUsuarios !== undefined ? formatNum(stats.totalUsuarios) : '-',
      icon: Users,
      description: 'Clientes registrados',
    },
    {
      title: 'Grupos Totales',
      value: stats?.totalGrupos !== undefined ? formatNum(stats.totalGrupos) : '-',
      icon: FolderOpen,
      description: 'Grupos de WhatsApp',
    },
    {
      title: `Entregas (${label})`,
      value: stats?.entregasPeriodo !== undefined ? formatNum(stats.entregasPeriodo) : '-',
      icon: Package,
      description: 'Total del período',
    },
    {
      title: `Ingresos (${label})`,
      value: stats?.ingresosPeriodo !== undefined ? `$${formatMXN(stats.ingresosPeriodo)}` : '-',
      icon: DollarSign,
      description: 'Total calculado',
    },
  ]

  return (
    <div className="space-y-4">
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
        {cards.map((card) => (
          <div key={card.title} className="bg-white rounded-lg border border-neutral-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-neutral-500">{card.title}</p>
                <p className="text-2xl font-semibold text-neutral-900 mt-1">{card.value}</p>
                <p className="text-xs text-neutral-400 mt-1">{card.description}</p>
              </div>
              <div className="w-10 h-10 bg-neutral-100 rounded-lg flex items-center justify-center">
                <card.icon className="w-5 h-5 text-neutral-600" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}