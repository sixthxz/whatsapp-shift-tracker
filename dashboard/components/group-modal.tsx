'use client'

import React from "react"

import { useState, useEffect } from 'react'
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

interface Group {
  id?: string  
  nombre: string
  whatsapp_group_id: string | null
  usuario_id: string  
  bot_instance_id?: string | null
  costo_por_foto: number
  costo_especial: number
  limite_fotos: number | null
}

interface User {
  id: string  
  nombre: string
  email: string
}

interface BotInstance {
  id: string
  nombre: string
  usuario_nombre?: string
  usuario_email?: string
  activo: boolean
}

interface GroupModalProps {
  open: boolean
  onClose: () => void
  group?: Group | null
  users: User[]
  botInstances: BotInstance[]
  onSuccess: () => void
}

export function GroupModal({ open, onClose, group, users, botInstances, onSuccess }: GroupModalProps) {
  const [formData, setFormData] = useState({
    nombre: '',
    whatsapp_group_id: '',
    usuario_id: '',
    bot_instance_id: 'unassigned',
    costo_por_foto: '10.00',
    costo_especial: '20.00',
    limite_fotos: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  useEffect(() => {
    if (group) {
      setFormData({
        nombre: group.nombre,
        whatsapp_group_id: group.whatsapp_group_id || '',
        usuario_id: group.usuario_id,
        bot_instance_id: group.bot_instance_id || 'unassigned',
        costo_por_foto: String(group.costo_por_foto),
        costo_especial: String(group.costo_especial),
        limite_fotos: group.limite_fotos ? String(group.limite_fotos) : '',
      })
    } else {
      setFormData({
        nombre: '',
        whatsapp_group_id: '',
        usuario_id: '',
        bot_instance_id: 'unassigned',
        costo_por_foto: '10.00',
        costo_especial: '20.00',
        limite_fotos: '',
      })
    }
    setError('')
  }, [group, open])
  
  // Auto-calcular costo especial como costo_base * 2
  const handleCostoBaseChange = (value: string) => {
    const costoBase = parseFloat(value) || 0
    setFormData({ 
      ...formData, 
      costo_por_foto: value,
      costo_especial: String((costoBase * 2).toFixed(2))
    })
  }
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    
    try {
      const url = group ? `/api/grupos/${group.id}` : '/api/grupos'
      const method = group ? 'PUT' : 'POST'
      
      const body = {
        nombre: formData.nombre,
        whatsapp_group_id: formData.whatsapp_group_id || null,
        usuario_id: formData.usuario_id,
        bot_instance_id: formData.bot_instance_id === 'unassigned' ? null : formData.bot_instance_id,
        costo_por_foto: parseFloat(formData.costo_por_foto),
        costo_especial: parseFloat(formData.costo_especial),
        limite_fotos: formData.limite_fotos ? parseInt(formData.limite_fotos) : null,
      }
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      
      const data = await res.json()
      
      if (!res.ok) {
        setError(data.error || 'Error al guardar')
        return
      }
      
      onSuccess()
      onClose()
    } catch (err) {
      setError('Error de conexión')
    } finally {
      setLoading(false)
    }
  }
  
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{group ? 'Editar Grupo' : 'Nuevo Grupo'}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre del Grupo</Label>
            <Input
              id="nombre"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              placeholder="Ej: Grupo Principal"
              required
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="usuario_id">Asignar a Cliente</Label>
            <Select
              value={formData.usuario_id}
              onValueChange={(value) => setFormData({ ...formData, usuario_id: value })}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar cliente" />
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

          <div className="space-y-2">
            <Label htmlFor="bot_instance_id">Bot que procesa el grupo</Label>
            <Select
              value={formData.bot_instance_id}
              onValueChange={(value) => setFormData({ ...formData, bot_instance_id: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar bot" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Del cliente / sin asignar</SelectItem>
                {botInstances.map((botInstance) => (
                  <SelectItem key={botInstance.id} value={String(botInstance.id)}>
                    {botInstance.nombre}
                    {botInstance.usuario_nombre ? ` (${botInstance.usuario_nombre})` : ''}
                    {!botInstance.activo ? ' - inactivo' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-neutral-500">
              Usa un bot compartido para clientes gestionados o deja sin asignar para el runner propio del cliente.
            </p>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="whatsapp_group_id">WhatsApp Group ID</Label>
            <Input
              id="whatsapp_group_id"
              value={formData.whatsapp_group_id}
              onChange={(e) => setFormData({ ...formData, whatsapp_group_id: e.target.value })}
              placeholder="120363XXXXXXXXXX@g.us"
              className="font-mono text-sm"
            />
            <p className="text-xs text-neutral-500">
              El ID del grupo de WhatsApp para el bot
            </p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="costo_por_foto">Costo Base ($)</Label>
              <Input
                id="costo_por_foto"
                type="number"
                step="0.01"
                min="0"
                value={formData.costo_por_foto}
                onChange={(e) => handleCostoBaseChange(e.target.value)}
                required
              />
              <p className="text-xs text-neutral-500">Entregas normales</p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="costo_especial">Costo Especial ($)</Label>
              <Input
                id="costo_especial"
                type="number"
                step="0.01"
                min="0"
                value={formData.costo_especial}
                onChange={(e) => setFormData({ ...formData, costo_especial: e.target.value })}
                required
              />
              <p className="text-xs text-neutral-500">Entregas especiales</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="limite_fotos">Límite de Fotos</Label>
            <Input
              id="limite_fotos"
              type="number"
              min="0"
              value={formData.limite_fotos}
              onChange={(e) => setFormData({ ...formData, limite_fotos: e.target.value })}
              placeholder="Sin límite"
            />
            <p className="text-xs text-neutral-500">
              Máximo de fotos a contar (deja vacío para ilimitado)
            </p>
          </div>
          
          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
          
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Guardando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
