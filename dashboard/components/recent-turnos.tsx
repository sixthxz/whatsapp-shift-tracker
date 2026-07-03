import { Badge } from '@/components/ui/badge'
import { AlertTriangle, XCircle } from 'lucide-react'

interface Turno {
  id: string  
  fecha: string
  total_fotos: number
  monto_calculado: number
  estado: 'abierto' | 'cerrado' | 'cancelado' | 'descartado'
  fue_modificado: boolean
  grupo_nombre: string
  usuario_nombre?: string
}

interface RecentTurnosProps {
  turnos?: Turno[]
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString.replace('Z', '').replace('+00:00', ''))
  return date.toLocaleString('es-MX', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  })
}

export function RecentTurnos({ turnos }: RecentTurnosProps) {
  return (
    <div className="bg-white rounded-lg border border-neutral-200 p-6">
      <h3 className="font-semibold text-neutral-900 mb-4">Actividad Reciente</h3>
      <div className="space-y-3">
        {turnos?.map((turno) => (
          <div 
            key={turno.id} 
            className={`flex items-center justify-between py-3 border-b border-neutral-100 last:border-0 ${
              turno.estado === 'descartado' ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-neutral-900">{turno.grupo_nombre}</p>
                  {turno.fue_modificado && turno.estado === 'cerrado' && (
                    <span title="Recierre">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                    </span>
                  )}
                  {turno.estado === 'descartado' && (
                    <span title="Descartado">
                      <XCircle className="w-4 h-4 text-red-500" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500">
                  {turno.usuario_nombre && `${turno.usuario_nombre} · `}{formatDateTime(turno.fecha)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className={`font-semibold ${turno.estado === 'descartado' ? 'text-neutral-400 line-through' : 'text-neutral-900'}`}>
                  {turno.total_fotos} Entregas
                </p>
                <p className={`text-xs ${turno.estado === 'descartado' ? 'text-neutral-400 line-through' : 'text-neutral-500'}`}>
                  ${parseFloat(String(turno.monto_calculado)).toFixed(2)}
                </p>
              </div>
              {turno.estado === 'descartado' ? (
                <Badge variant="outline" className="border-red-300 text-red-700">
                  Descartado
                </Badge>
              ) : turno.fue_modificado ? (
                <Badge variant="default" className="bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
                  Reajustado
                </Badge>
              ) : (
                <Badge variant={turno.estado === 'cerrado' ? 'default' : 'secondary'} 
                       className={turno.estado === 'cerrado' ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}>
                  {turno.estado}
                </Badge>
              )}
            </div>
          </div>
        ))}
        {(!turnos || turnos.length === 0) && (
          <p className="text-neutral-500 text-sm text-center py-4">No hay actividad reciente</p>
        )}
      </div>
    </div>
  )
}