'use client'

import { useState, useEffect } from 'react'

interface CacheStatus {
  isOnline: boolean
  lastUpdate: Date | null
  updateStatus: () => void
}

export function useCacheStatus(): CacheStatus {
  const [isOnline, setIsOnline] = useState(true)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  useEffect(() => {
    // Detectar estado online/offline
    const handleOnline = () => {
      setIsOnline(true)
      // Cuando vuelve online, actualizar timestamp
      updateStatus()
    }
    
    const handleOffline = () => setIsOnline(false)

    setIsOnline(navigator.onLine)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Cargar última actualización del localStorage
    const storedUpdate = localStorage.getItem('last-cache-update')
    if (storedUpdate) {
      setLastUpdate(new Date(storedUpdate))
    } else {
      // Si no hay fecha guardada, establecer la actual
      updateStatus()
    }

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const updateStatus = () => {
    const now = new Date()
    setLastUpdate(now)
    localStorage.setItem('last-cache-update', now.toISOString())
  }

  return { isOnline, lastUpdate, updateStatus }
}

export function formatLastUpdate(date: Date | null, isOnline: boolean): string {
  if (isOnline) {
    return 'En línea'
  }

  if (!date) {
    return 'Offline'
  }

  const formatted = date.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })

  return `Última actualización ${formatted} - Offline`
}