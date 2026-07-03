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
import { MoreHorizontal, Pencil, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'

interface Group {
  id: string 
  nombre: string
  whatsapp_group_id: string | null
  usuario_id: string  
  bot_instance_id?: string | null
  usuario_nombre?: string
  usuario_email?: string
  bot_instance_nombre?: string | null
  bot_instance_activo?: boolean | null
  costo_por_foto: number
  costo_especial: number
  limite_fotos: number | null
  activo: boolean
  created_at: string
}

interface GroupsTableProps {
  groups: Group[]
  onEdit: (group: Group) => void
  onRefresh: () => void
}

export function GroupsTable({ groups, onEdit, onRefresh }: GroupsTableProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [groupToDelete, setGroupToDelete] = useState<Group | null>(null)
  const [loading, setLoading] = useState(false)
  
  const handleDelete = async () => {
    if (!groupToDelete) return
    
    setLoading(true)
    try {
      await fetch(`/api/grupos/${groupToDelete.id}`, { method: 'DELETE' })
      onRefresh()
    } catch (error) {
      console.error('Error deleting group:', error)
    } finally {
      setLoading(false)
      setDeleteDialogOpen(false)
      setGroupToDelete(null)
    }
  }
  
  const handleToggleActive = async (group: Group) => {
    try {
      await fetch(`/api/grupos/${group.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: !group.activo }),
      })
      onRefresh()
    } catch (error) {
      console.error('Error toggling group:', error)
    }
  }
  
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Grupo</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Bot</TableHead>
            <TableHead>WhatsApp ID</TableHead>
            <TableHead className="text-center">Costo Base</TableHead>
            <TableHead className="text-center">Costo Especial</TableHead>
            <TableHead className="text-center">Límite</TableHead>
            <TableHead className="text-center">Estado</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => (
            <TableRow key={group.id}>
              <TableCell className="font-medium">{group.nombre}</TableCell>
              <TableCell>
                <div>
                  <p className="text-sm text-neutral-900">{group.usuario_nombre || 'Sin asignar'}</p>
                  <p className="text-xs text-neutral-500">{group.usuario_email}</p>
                </div>
              </TableCell>
              <TableCell>
                {group.bot_instance_nombre ? (
                  <div>
                    <p className="text-sm text-neutral-900">{group.bot_instance_nombre}</p>
                    {group.bot_instance_activo === false && (
                      <p className="text-xs text-red-600">Bot inactivo</p>
                    )}
                  </div>
                ) : (
                  <span className="text-sm text-neutral-400">Del cliente</span>
                )}
              </TableCell>
              <TableCell className="font-mono text-xs text-neutral-600">
                {group.whatsapp_group_id ? (
                  <span className="truncate block max-w-[120px]" title={group.whatsapp_group_id}>
                    {group.whatsapp_group_id}
                  </span>
                ) : (
                  <span className="text-neutral-400">No configurado</span>
                )}
              </TableCell>
              <TableCell className="text-center text-neutral-900">
                ${parseFloat(String(group.costo_por_foto)).toFixed(2)}
              </TableCell>
              <TableCell className="text-center">
                <span className="font-semibold text-green-700">
                  ${parseFloat(String(group.costo_especial)).toFixed(2)}
                </span>
              </TableCell>
              <TableCell className="text-center text-neutral-600">
                {group.limite_fotos ?? 'Sin límite'}
              </TableCell>
              <TableCell className="text-center">
                <Badge variant={group.activo ? 'default' : 'outline'} className={group.activo ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}>
                  {group.activo ? 'Activo' : 'Inactivo'}
                </Badge>
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(group)}>
                      <Pencil className="h-4 w-4 mr-2" />
                      Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleToggleActive(group)}>
                      {group.activo ? (
                        <>
                          <ToggleLeft className="h-4 w-4 mr-2" />
                          Desactivar
                        </>
                      ) : (
                        <>
                          <ToggleRight className="h-4 w-4 mr-2" />
                          Activar
                        </>
                      )}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => {
                        setGroupToDelete(group)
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
          {groups.length === 0 && (
            <TableRow>
              <TableCell colSpan={9} className="text-center text-neutral-500 py-8">
                No hay grupos registrados
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Grupo</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el grupo &quot;{groupToDelete?.nombre}&quot;? 
              Esta acción no se puede deshacer y eliminará todos los turnos y datos asociados.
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
