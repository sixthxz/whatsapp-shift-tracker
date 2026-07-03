'use client'

import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { LayoutDashboard, Settings } from 'lucide-react'

export function AdminNav() {
  const pathname = usePathname()
  const router = useRouter()
  const isAdmin = pathname === '/admin'
  
  return (
    <div className="flex items-center gap-2">
      <Button
        variant={!isAdmin ? 'default' : 'outline'}
        size="sm"
        onClick={() => router.push('/dashboard')}
        className="gap-2"
      >
        <LayoutDashboard className="w-4 h-4" />
        Dashboard
      </Button>
      <Button
        variant={isAdmin ? 'default' : 'outline'}
        size="sm"
        onClick={() => router.push('/admin')}
        className="gap-2"
      >
        <Settings className="w-4 h-4" />
        Admin
      </Button>
    </div>
  )
}