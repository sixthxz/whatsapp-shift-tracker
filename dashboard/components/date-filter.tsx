'use client'

import { Input } from '@/components/ui/input'

interface DateFilterProps {
  fechaDesde: string
  fechaHasta: string
  onFechaDesdeChange: (value: string) => void
  onFechaHastaChange: (value: string) => void
}

export function DateFilter({
  fechaDesde,
  fechaHasta,
  onFechaDesdeChange,
  onFechaHastaChange,
}: DateFilterProps) {
  return (
    <div className="flex items-center gap-2 w-full sm:w-auto">
      <Input
        type="date"
        value={fechaDesde}
        onChange={(e) => onFechaDesdeChange(e.target.value)}
        className="flex-1 sm:w-[140px] h-9 text-sm"
        placeholder="Desde"
      />
      <span className="text-neutral-400 flex-shrink-0">-</span>
      <Input
        type="date"
        value={fechaHasta}
        onChange={(e) => onFechaHastaChange(e.target.value)}
        className="flex-1 sm:w-[140px] h-9 text-sm"
        placeholder="Hasta"
      />
    </div>
  )
}