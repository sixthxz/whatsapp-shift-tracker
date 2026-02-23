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

interface User {
  id?: string
  username?: string | null
  email: string
  nombre: string
  rol: 'admin' | 'usuario'
  telefono_reporte?: string | null
}

interface UserModalProps {
  open: boolean
  onClose: () => void
  user?: User | null
  onSuccess: () => void
}

export function UserModal({ open, onClose, user, onSuccess }: UserModalProps) {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    nombre: '',
    rol: 'usuario' as 'admin' | 'usuario',
    telefono_reporte: '',
    codigo_pais: '52', // México por defecto
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  useEffect(() => {
    if (user) {
      // Parsear el teléfono para separar código de país y número
      let codigoPais = '52'
      let telefono = ''
      
      if (user.telefono_reporte) {
        const numeroLimpio = user.telefono_reporte.replace(/\D/g, '')
        // Si empieza con 52 (México)
        if (numeroLimpio.startsWith('52')) {
          codigoPais = '52'
          telefono = numeroLimpio.slice(2)
        }
        // Si empieza con 1 (USA/Canadá)
        else if (numeroLimpio.startsWith('1')) {
          codigoPais = '1'
          telefono = numeroLimpio.slice(1)
        }
        // Si empieza con 34 (España)
        else if (numeroLimpio.startsWith('34')) {
          codigoPais = '34'
          telefono = numeroLimpio.slice(2)
        }
        // Otros casos
        else {
          telefono = numeroLimpio
        }
      }
      
      setFormData({
        username: user.username || '',
        email: user.email,
        password: '',
        nombre: user.nombre,
        rol: user.rol,
        telefono_reporte: telefono,
        codigo_pais: codigoPais,
      })
    } else {
      setFormData({
        username: '',
        email: '',
        password: '',
        nombre: '',
        rol: 'usuario',
        telefono_reporte: '',
        codigo_pais: '52',
      })
    }
    setError('')
  }, [user, open])
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    
    try {
      const url = user ? `/api/usuarios/${user.id}` : '/api/usuarios'
      const method = user ? 'PUT' : 'POST'
      
      // Combinar código de país + número de teléfono
      const telefonoCompleto = formData.telefono_reporte 
        ? `${formData.codigo_pais}${formData.telefono_reporte.replace(/\D/g, '')}`
        : null
      
      const body: any = {
        username: formData.username || null,
        email: formData.email,
        nombre: formData.nombre,
        rol: formData.rol,
        telefono_reporte: telefonoCompleto,
      }
      
      if (formData.password) {
        body.password = formData.password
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
          <DialogTitle>{user ? 'Editar Usuario' : 'Nuevo Usuario'}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre</Label>
            <Input
              id="nombre"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              placeholder="Juan Pérez"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="username">Usuario (para iniciar sesión)</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="usuario123"
              autoComplete="username"
            />
            <p className="text-xs text-muted-foreground">
              Opcional. El usuario puede usar este nombre o su email para iniciar sesión.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="telefono_reporte">Teléfono de reporte (opcional)</Label>
            <div className="flex gap-2">
              <Select
                value={formData.codigo_pais}
                onValueChange={(value) => setFormData({ ...formData, codigo_pais: value })}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="52">🇲🇽 +52 México</SelectItem>
                  <SelectItem value="1">🇺🇸 +1 USA/Canadá</SelectItem>
                  <SelectItem value="34">🇪🇸 +34 España</SelectItem>
                  <SelectItem value="54">🇦🇷 +54 Argentina</SelectItem>
                  <SelectItem value="56">🇨🇱 +56 Chile</SelectItem>
                  <SelectItem value="57">🇨🇴 +57 Colombia</SelectItem>
                </SelectContent>
              </Select>
              <Input
                id="telefono_reporte"
                type="tel"
                placeholder="4437232320"
                value={formData.telefono_reporte}
                onChange={(e) => setFormData({ ...formData, telefono_reporte: e.target.value })}
                className="flex-1"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Formato WhatsApp: {formData.codigo_pais}{formData.telefono_reporte ? formData.telefono_reporte : 'XXXXXXXXXX'}@c.us
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="usuario@example.com"
              required
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="password">
              Contraseña {user && <span className="text-neutral-400">(dejar vacío para mantener)</span>}
            </Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder={user ? '••••••••' : 'Contraseña'}
              required={!user}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="rol">Rol</Label>
            <Select
              value={formData.rol}
              onValueChange={(value: 'admin' | 'usuario') => setFormData({ ...formData, rol: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="usuario">Usuario (Cliente)</SelectItem>
                <SelectItem value="admin">Administrador</SelectItem>
              </SelectContent>
            </Select>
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