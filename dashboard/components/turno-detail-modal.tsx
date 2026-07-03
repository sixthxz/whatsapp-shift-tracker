'use client'

import useSWR from 'swr'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { AlertTriangle, Camera, Minus, Plus } from 'lucide-react'

const fetcher = (url: string) => fetch(url).then(res => res.json())

interface TurnoDetailModalProps {
  open: boolean
  onClose: () => void
  turnoId: string | null 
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

function formatTime(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleTimeString('es-MX', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

export function TurnoDetailModal({ open, onClose, turnoId }: TurnoDetailModalProps) {
  const { data, isLoading } = useSWR(
    turnoId ? `/api/turnos/${turnoId}` : null,
    fetcher
  )
  
  const turno = data?.turno
  
  const corteInicial = turno ? (
    parseFloat(turno.ganancia_base || 0) + 
    parseFloat(turno.ajuste_especial || 0) +
    parseFloat(turno.monto_recolecciones || 0)
  ) : 0

  // Usar el costo_especial real del servidor
  const costoBase = turno ? parseFloat(turno.costo_por_foto) : 0
  const costoEspecial = turno
    ? parseFloat(turno.costo_especial ?? turno.costo_por_foto * 2)
    : 0
  
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Detalle del Turno
            {turno?.fue_modificado && (
              <Badge variant="outline" className="text-amber-600 border-amber-300">
                <AlertTriangle className="w-3 h-3 mr-1" />
                Modificado
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="py-8 text-center text-neutral-500">Cargando...</div>
        ) : turno ? (
          <div className="space-y-6 mt-4">
            {/* Summary */}
            <div className="bg-neutral-50 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-neutral-500">Grupo</p>
                  <p className="font-medium text-neutral-900">{turno.grupo_nombre}</p>
                </div>
                <div>
                  <p className="bg-blue-50 text-xs text-blue-900">Corte Inicial</p>
                  <p className="font-medium text-blue-600">${corteInicial.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Total Entregas</p>
                  <p className="text-2xl font-bold text-neutral-900">{turno.total_fotos}</p>
                </div>
                <div>
                  <p className="bg-green-50 text-xs text-green-900">Corte Final</p>
                  <p className="text-2xl font-bold text-green-600">
                    ${parseFloat(turno.monto_calculado).toFixed(2)}
                  </p>
                </div>
              </div>
              
              <Separator className="my-4" />
              
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-500">
                    Entregas de ${costoBase.toFixed(2)}
                  </span>
                  <span className="font-medium">{turno.fotos_base}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-500">
                    Entregas de ${costoEspecial.toFixed(2)} (Especiales)
                  </span>
                  <span className="font-medium text-green-600">{turno.extras}</span>
                </div>
              </div>
            </div>
            
            {/* Recolecciones */}
            <div>
              <h4 className="font-medium text-neutral-900 mb-3 flex items-center gap-2">
                <Camera className="w-4 h-4" />
                Recolecciones ({turno.recolecciones?.length || 0})
              </h4>
              {turno.recolecciones?.length > 0 ? (
                <div className="space-y-2">
                  {turno.recolecciones.map((rec: any, index: number) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between py-2 px-3 bg-neutral-50 rounded text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-neutral-600">#{index + 1}</span>
                        <span className="font-medium">{rec.cantidad} de ${rec.monto}</span>
                      </div>
                      <span className="text-xs text-neutral-400">
                        {formatTime(rec.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-neutral-500">No hay recolecciones registradas</p>
              )}
            </div>
            
            {/* Deducciones */}
            {turno.deducciones?.length > 0 && (
              <div>
                <h4 className="font-medium text-neutral-900 mb-3 flex items-center gap-2">
                  <Minus className="w-4 h-4" />
                  Deducciones ({turno.deducciones.length})
                </h4>
                <div className="space-y-2">
                  {turno.deducciones.map((ded: any, index: number) => (
                    <div
                      key={ded.id}
                      className="flex items-center justify-between py-2 px-3 bg-red-50 rounded text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-neutral-600">#{index + 1}</span>
                        <span className="text-red-700">{ded.contexto}</span>
                      </div>
                      <span className="font-medium text-red-600">-${ded.monto}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Extras */}
            {turno.extras_detalle?.length > 0 && (
              <div>
                <h4 className="font-medium text-neutral-900 mb-3 flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Extras ({turno.extras_detalle.length})
                </h4>
                <div className="space-y-2">
                  {turno.extras_detalle.map((ext: any, index: number) => (
                    <div
                      key={ext.id}
                      className="flex items-center justify-between py-2 px-3 bg-green-50 rounded text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-neutral-600">#{index + 1}</span>
                        <span className="text-green-700">{ext.contexto}</span>
                      </div>
                      <span className="font-medium text-green-600">+${ext.monto}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Fecha */}
            <div className="text-xs text-neutral-400 space-y-1">
              <p>Fecha: {formatDateTime(turno.fecha_inicio)}</p>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-neutral-500">No se encontró el turno</div>
        )}
      </DialogContent>
    </Dialog>
  )
}