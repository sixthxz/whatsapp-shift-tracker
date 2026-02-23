'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Menu, X, LayoutDashboard, Settings, LogOut, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCacheStatus, formatLastUpdate } from '@/app/hooks/use-cache-status'

interface MobileMenuProps {
  userName: string
  isAdmin?: boolean
}

export function MobileMenu({ userName, isAdmin = false }: MobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const { isOnline, lastUpdate } = useCacheStatus()

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
  }

  const menuItems = [
    {
      icon: LayoutDashboard,
      label: 'Dashboard',
      path: '/dashboard',
      show: true,
    },
    {
      icon: Settings,
      label: 'Admin',
      path: '/admin',
      show: isAdmin,
    },
  ].filter(item => item.show)

  return (
    <>
      {/* Hamburger Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 rounded-md hover:bg-neutral-100 transition-colors lg:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="w-5 h-5 text-neutral-700" />
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Slide-out Menu */}
      <div
        className={`fixed top-0 right-0 h-full w-64 bg-white shadow-xl z-50 transform transition-transform duration-300 ease-in-out lg:hidden ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-neutral-200">
            <h2 className="font-semibold text-neutral-900">Menú</h2>
            <button
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-md hover:bg-neutral-100 transition-colors"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5 text-neutral-700" />
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 p-4">
            <div className="space-y-2">
              {menuItems.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.path

                return (
                  <button
                    key={item.path}
                    onClick={() => {
                      router.push(item.path)
                      setIsOpen(false)
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </nav>

          {/* User Info & Status */}
          <div className="p-4 border-t border-neutral-200 space-y-3">
            <div>
              <p className="text-sm font-medium text-neutral-900">{userName}</p>
              {!isOnline && (
                <div className="mt-2 flex items-start gap-2 p-2 bg-amber-50 rounded-md border border-amber-200">
                  <WifiOff className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-amber-900">Modo Offline</p>
                    <p className="text-xs text-amber-700 italic break-words">
                      {lastUpdate 
                        ? `Última actualización ${lastUpdate.toLocaleString('es-MX', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          })}`
                        : 'Sin datos cacheados'
                      }
                    </p>
                  </div>
                </div>
              )}
              {isOnline && (
                <p className="text-xs text-neutral-500 italic mt-1">
                  En línea
                </p>
              )}
            </div>

            {/* Logout Button */}
            <Button
              variant="outline"
              className="w-full justify-start gap-3"
              onClick={() => {
                handleLogout()
                setIsOpen(false)
              }}
            >
              <LogOut className="w-5 h-5" />
              Cerrar Sesión
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}