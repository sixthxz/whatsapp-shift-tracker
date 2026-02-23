'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Grupo {
  id: string
  nombre: string
}

interface GroupSelectorProps {
  grupos: Grupo[]
  value: string
  onChange: (value: string) => void
}

export function GroupSelector({ grupos, value, onChange }: GroupSelectorProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-[180px]">
        <SelectValue placeholder="Todos los grupos" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos los grupos</SelectItem>
        {grupos.map((grupo) => (
          <SelectItem key={grupo.id} value={String(grupo.id)}>
            {grupo.nombre}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}