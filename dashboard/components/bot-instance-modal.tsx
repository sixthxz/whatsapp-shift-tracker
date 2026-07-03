'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Copy } from 'lucide-react'
import type { BotInstance } from '@/components/bot-instances-table'

interface User {
  id: string
  nombre: string
  email: string
  rol: 'admin' | 'usuario'
}

interface BotInstanceModalProps {
  open: boolean
  onClose: () => void
  botInstance?: BotInstance | null
  users: User[]
  onSuccess: () => void
}

export function BotInstanceModal({
  open,
  onClose,
  botInstance,
  users,
  onSuccess,
}: BotInstanceModalProps) {
  const [formData, setFormData] = useState({
    nombre: 'Bot principal',
    usuario_id: '',
  })
  const [generatedToken, setGeneratedToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (botInstance) {
      setFormData({
        nombre: botInstance.nombre,
        usuario_id: botInstance.usuario_id,
      })
    } else {
      setFormData({
        nombre: 'Bot principal',
        usuario_id: '',
      })
    }

    setGeneratedToken('')
    setError('')
  }, [botInstance, open])

  const handleClose = () => {
    setGeneratedToken('')
    setError('')
    onClose()
  }

  const copyToken = async () => {
    if (!generatedToken) return
    await navigator.clipboard?.writeText(generatedToken)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const url = botInstance ? `/api/bot-instances/${botInstance.id}` : '/api/bot-instances'
      const method = botInstance ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Error al guardar')
        return
      }

      onSuccess()

      if (!botInstance && data.token) {
        setGeneratedToken(data.token)
        return
      }

      handleClose()
    } catch {
      setError('Error de conexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{botInstance ? 'Editar Bot' : 'Nuevo Bot'}</DialogTitle>
        </DialogHeader>

        {generatedToken ? (
          <div className="space-y-4 mt-4">
            <p className="text-sm text-neutral-600">
              Este token solo se muestra una vez. Configuralo como BOT_INSTANCE_TOKEN en el runner del cliente.
            </p>
            <div className="flex gap-2">
              <Input value={generatedToken} readOnly className="font-mono text-xs" />
              <Button type="button" variant="outline" size="icon" onClick={copyToken}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex justify-end">
              <Button type="button" onClick={handleClose}>
                Cerrar
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="bot_nombre">Nombre</Label>
              <Input
                id="bot_nombre"
                value={formData.nombre}
                onChange={(event) => setFormData({ ...formData, nombre: event.target.value })}
                placeholder="Bot principal"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bot_usuario_id">Cuenta propietaria</Label>
              <Select
                value={formData.usuario_id}
                onValueChange={(value) => setFormData({ ...formData, usuario_id: value })}
                required
              >
                <SelectTrigger>
                <SelectValue placeholder="Seleccionar cuenta" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={String(user.id)}>
                      {user.nombre} ({user.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
