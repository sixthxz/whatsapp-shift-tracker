'use client'

import { useState } from 'react'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Copy, MoreHorizontal, Pencil, Power, RefreshCw, Trash2 } from 'lucide-react'

export interface BotInstance {
  id: string
  usuario_id: string
  nombre: string
  activo: boolean
  last_seen_at: string | null
  last_ip: string | null
  version: string | null
  version_status?: 'unknown' | 'current' | 'update_available' | 'unsupported'
  lease_owner_label?: string | null
  lease_expires_at?: string | null
  created_at: string
  usuario_nombre: string
  usuario_email: string
  usuario_activo: boolean
}

interface BotInstancesTableProps {
  botInstances: BotInstance[]
  onEdit: (botInstance: BotInstance) => void
  onRefresh: () => void
}

function getVersionLabel(status: BotInstance['version_status']) {
  switch (status) {
    case 'current':
      return 'Actualizado'
    case 'update_available':
      return 'Update disponible'
    case 'unsupported':
      return 'Obsoleto'
    default:
      return 'Desconocido'
  }
}

function getVersionClassName(status: BotInstance['version_status']) {
  switch (status) {
    case 'current':
      return 'bg-green-100 text-green-800 hover:bg-green-100'
    case 'update_available':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100'
    case 'unsupported':
      return 'bg-red-100 text-red-800 hover:bg-red-100'
    default:
      return ''
  }
}

export function BotInstancesTable({ botInstances, onEdit, onRefresh }: BotInstancesTableProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [botToDelete, setBotToDelete] = useState<BotInstance | null>(null)
  const [tokenDialogOpen, setTokenDialogOpen] = useState(false)
  const [generatedToken, setGeneratedToken] = useState('')
  const [loading, setLoading] = useState(false)

  const handleToggleActive = async (botInstance: BotInstance) => {
    await fetch(`/api/bot-instances/${botInstance.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activo: !botInstance.activo }),
    })
    onRefresh()
  }

  const handleRegenerateToken = async (botInstance: BotInstance) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/bot-instances/${botInstance.id}/token`, { method: 'POST' })
      const data = await res.json()

      if (res.ok && data.token) {
        setGeneratedToken(data.token)
        setTokenDialogOpen(true)
        onRefresh()
      }
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!botToDelete) return

    setLoading(true)
    try {
      await fetch(`/api/bot-instances/${botToDelete.id}`, { method: 'DELETE' })
      onRefresh()
    } finally {
      setLoading(false)
      setDeleteDialogOpen(false)
      setBotToDelete(null)
    }
  }

  const copyToken = async () => {
    if (!generatedToken) return
    await navigator.clipboard?.writeText(generatedToken)
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Bot</TableHead>
            <TableHead>Cuenta</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Ultima conexion</TableHead>
            <TableHead>Lease</TableHead>
            <TableHead>Version</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {botInstances.map((botInstance) => (
            <TableRow key={botInstance.id}>
              <TableCell>
                <div>
                  <p className="font-medium text-neutral-900">{botInstance.nombre}</p>
                  <p className="text-xs text-neutral-500 font-mono">{botInstance.id}</p>
                </div>
              </TableCell>
              <TableCell>
                <div>
                  <p className="text-sm text-neutral-900">{botInstance.usuario_nombre}</p>
                  <p className="text-xs text-neutral-500">{botInstance.usuario_email}</p>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <Badge
                    variant={botInstance.activo ? 'default' : 'outline'}
                    className={botInstance.activo ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}
                  >
                    {botInstance.activo ? 'Activo' : 'Inactivo'}
                  </Badge>
                  {!botInstance.usuario_activo && (
                    <span className="text-xs text-red-600">Usuario inactivo</span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-sm text-neutral-600">
                {botInstance.last_seen_at
                  ? new Date(botInstance.last_seen_at).toLocaleString('es-MX')
                  : 'Nunca'}
                {botInstance.last_ip && (
                  <span className="block text-xs text-neutral-400">{botInstance.last_ip}</span>
                )}
              </TableCell>
              <TableCell className="text-sm text-neutral-600">
                {botInstance.lease_owner_label || '-'}
                {botInstance.lease_expires_at && (
                  <span className="block text-xs text-neutral-400">
                    expira {new Date(botInstance.lease_expires_at).toLocaleTimeString('es-MX')}
                  </span>
                )}
              </TableCell>
              <TableCell className="text-sm text-neutral-600">
                <div className="flex flex-col gap-1">
                  <span>{botInstance.version || '-'}</span>
                  <Badge
                    variant={botInstance.version_status === 'unknown' ? 'outline' : 'default'}
                    className={getVersionClassName(botInstance.version_status)}
                  >
                    {getVersionLabel(botInstance.version_status)}
                  </Badge>
                </div>
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(botInstance)}>
                      <Pencil className="h-4 w-4 mr-2" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleToggleActive(botInstance)}>
                      <Power className="h-4 w-4 mr-2" />
                      {botInstance.activo ? 'Desactivar' : 'Activar'}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={loading}
                      onClick={() => handleRegenerateToken(botInstance)}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Regenerar token
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => {
                        setBotToDelete(botInstance)
                        setDeleteDialogOpen(true)
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Eliminar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
          {botInstances.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-neutral-500 py-8">
                No hay bots registrados
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Dialog open={tokenDialogOpen} onOpenChange={setTokenDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nuevo token de bot</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-neutral-600">
              Este token solo se muestra una vez. Configuralo como BOT_INSTANCE_TOKEN en el runner.
            </p>
            <div className="flex gap-2">
              <Input value={generatedToken} readOnly className="font-mono text-xs" />
              <Button type="button" variant="outline" size="icon" onClick={copyToken}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar bot</AlertDialogTitle>
            <AlertDialogDescription>
              Esto revoca permanentemente el acceso de {botToDelete?.nombre}. Puedes desactivarlo si solo quieres pausarlo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={loading}
              className="bg-red-600 hover:bg-red-700"
            >
              {loading ? 'Eliminando...' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
