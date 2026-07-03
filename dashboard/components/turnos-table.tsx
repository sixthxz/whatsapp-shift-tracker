'use client'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Eye, AlertTriangle, XCircle } from 'lucide-react'

interface Turno {
  id: string
  fecha: string
  grupo_nombre: string
  total_fotos: number
  fotos_base: number
  total_recolecciones: number
  total_extras: number
  total_deducciones: number
  monto_calculado: number
  estado: 'abierto' | 'cerrado' | 'cancelado' | 'descartado'
  fue_modificado: boolean
  cerrado_en: string | null
}

interface TurnosTableProps {
  turnos: Turno[]
  onViewDetail: (turnoId: string) => void
  isLoading?: boolean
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

function formatDateTimeShort(dateString: string): string {
  const date = new Date(dateString.replace('Z', '').replace('+00:00', ''))
  return date.toLocaleString('es-MX', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

function TurnoStatusBadge({ turno }: { turno: Turno }) {
  if (turno.estado === 'descartado') {
    return (
      <Badge variant="outline" className="border-red-300 text-red-700">
        <XCircle className="w-3 h-3 mr-1" />
        Descartado
      </Badge>
    )
  }
  if (turno.fue_modificado) {
    return (
      <Badge variant="default" className="bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Reajustado
      </Badge>
    )
  }
  return (
    <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">
      Cerrado
    </Badge>
  )
}

function Spinner() {
  return (
    <div className="flex items-center justify-center min-h-[360px]">
      <div className="w-6 h-6 border-2 border-neutral-200 border-t-neutral-500 rounded-full animate-spin" />
    </div>
  )
}

function MobileTurnoRow({ turno, onViewDetail }: { turno: Turno; onViewDetail: (id: string) => void }) {
  return (
    <button
      onClick={() => onViewDetail(turno.id)}
      className={`w-full text-left px-4 py-3 border-b border-neutral-100 last:border-0 bg-neutral-50 active:bg-neutral-100 ${
        turno.estado === 'descartado' ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-medium text-neutral-900 truncate">
              {turno.grupo_nombre}
            </span>
            {turno.fue_modificado && turno.estado === 'cerrado' && (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
            )}
            {turno.estado === 'descartado' && (
              <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
            )}
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            {formatDateTimeShort(turno.fecha)} · {turno.total_fotos} entregas
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`font-semibold text-base ${
            turno.estado === 'descartado' ? 'line-through text-neutral-400' : 'text-neutral-900'
          }`}>
            ${parseFloat(String(turno.monto_calculado)).toFixed(2)}
          </p>
          <div className="flex justify-end mt-0.5">
            <TurnoStatusBadge turno={turno} />
          </div>
        </div>
      </div>
    </button>
  )
}

export function TurnosTable({ turnos, onViewDetail, isLoading = false }: TurnosTableProps) {
  return (
    <>
      {/* Mobile list view */}
      <div className="lg:hidden">
        {isLoading ? (
          <Spinner />
        ) : turnos.length > 0 ? (
          <>
            <p className="px-4 py-2 text-xs text-neutral-400 border-b border-neutral-100">
              Toca un turno para ver el detalle →
            </p>
            {turnos.map((turno) => (
              <MobileTurnoRow key={turno.id} turno={turno} onViewDetail={onViewDetail} />
            ))}
          </>
        ) : (
          <p className="text-center text-neutral-500 py-8 text-sm">
            No hay turnos para mostrar
          </p>
        )}
      </div>

      {/* Desktop table view */}
      <div className="hidden lg:block">
        {isLoading ? (
          <Spinner />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Grupo</TableHead>
                <TableHead className="text-center">Entregas</TableHead>
                <TableHead className="text-center">Recolecciones</TableHead>
                <TableHead className="text-center">Extras</TableHead>
                <TableHead className="text-center">Deducciones</TableHead>
                <TableHead className="text-right">Corte</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-center">Detalles</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {turnos.map((turno) => (
                <TableRow key={turno.id} className={turno.estado === 'descartado' ? 'opacity-60' : ''}>
                  <TableCell className="font-medium text-sm">{formatDateTime(turno.fecha)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {turno.grupo_nombre}
                      {turno.fue_modificado && turno.estado === 'cerrado' && (
                        <span title="Este es un recierre (corrige el anterior)">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                        </span>
                      )}
                      {turno.estado === 'descartado' && (
                        <span title="Turno descartado por recierre">
                          <XCircle className="w-4 h-4 text-red-500" />
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center font-medium">{turno.total_fotos}</TableCell>
                  <TableCell className="text-center">
                    {turno.total_recolecciones > 0 ? (
                      <span className="text-blue-600">{turno.total_recolecciones}</span>
                    ) : (
                      <span className="text-neutral-400">0</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {turno.total_extras > 0 ? (
                      <span className="text-green-600">{turno.total_extras}</span>
                    ) : (
                      <span className="text-neutral-400">0</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {turno.total_deducciones > 0 ? (
                      <span className="text-red-600">{turno.total_deducciones}</span>
                    ) : (
                      <span className="text-neutral-400">0</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {turno.estado === 'descartado' ? (
                      <span className="line-through text-neutral-400">
                        ${parseFloat(String(turno.monto_calculado)).toFixed(2)}
                      </span>
                    ) : (
                      <span>${parseFloat(String(turno.monto_calculado)).toFixed(2)}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <TurnoStatusBadge turno={turno} />
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => onViewDetail(turno.id)}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {turnos.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-neutral-500 py-8">
                    No hay turnos para mostrar
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  )
}