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
import { MoreHorizontal, Pencil, Trash2, UserCheck, UserX } from 'lucide-react'

interface User {
  id: string 
  username?: string | null
  email: string
  nombre: string
  rol: 'admin' | 'usuario'
  activo: boolean
  created_at: string
  telefono_reporte?: string | null
}

interface UsersTableProps {
  users: User[]
  onEdit: (user: User) => void
  onRefresh: () => void
}

export function UsersTable({ users, onEdit, onRefresh }: UsersTableProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [loading, setLoading] = useState(false)
  
  const handleDelete = async () => {
    if (!userToDelete) return
    
    setLoading(true)
    try {
      await fetch(`/api/usuarios/${userToDelete.id}`, { method: 'DELETE' })
      onRefresh()
    } catch (error) {
      console.error('Error deleting user:', error)
    } finally {
      setLoading(false)
      setDeleteDialogOpen(false)
      setUserToDelete(null)
    }
  }
  
  const handleToggleActive = async (user: User) => {
    try {
      await fetch(`/api/usuarios/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: !user.activo }),
      })
      onRefresh()
    } catch (error) {
      console.error('Error toggling user:', error)
    }
  }
  
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nombre</TableHead>
            <TableHead>Usuario</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Teléfono</TableHead>
            <TableHead>Rol</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Creado</TableHead>
            <TableHead className="w-[50px]">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
            <TableCell className="font-medium">{user.nombre}</TableCell>
            <TableCell>
              {user.username ? (
                <span className="text-sm font-mono text-neutral-700">{user.username}</span>
              ) : (
                <span className="text-sm text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell className="text-neutral-600">{user.email}</TableCell>
            <TableCell>
              {user.telefono_reporte ? (
                <span className="text-sm">{user.telefono_reporte}</span>
              ) : (
                <span className="text-sm text-muted-foreground">No configurado</span>
              )}
            </TableCell>
            <TableCell>
              <Badge variant={user.rol === 'admin' ? 'default' : 'secondary'}>
                {user.rol}
              </Badge>
            </TableCell>
            <TableCell>
              <Badge variant={user.activo ? 'default' : 'outline'} className={user.activo ? 'bg-green-100 text-green-800 hover:bg-green-100' : ''}>
                {user.activo ? 'Activo' : 'Inactivo'}
              </Badge>
            </TableCell>
            <TableCell className="text-neutral-500 text-sm">
              {new Date(user.created_at).toLocaleDateString('es-MX')}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEdit(user)}>
                    <Pencil className="h-4 w-4 mr-2" />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleToggleActive(user)}>
                    {user.activo ? (
                      <>
                        <UserX className="h-4 w-4 mr-2" />
                        Desactivar
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-4 w-4 mr-2" />
                        Activar
                      </>
                    )}
                  </DropdownMenuItem>
                  {user.rol !== 'admin' && (
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => {
                        setUserToDelete(user)
                        setDeleteDialogOpen(true)
                      }}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Eliminar
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
          ))}
          {users.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-neutral-500 py-8">
                No hay usuarios registrados
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Usuario</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar a {userToDelete?.nombre}? 
              Esta acción no se puede deshacer y eliminará todos los grupos y datos asociados.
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