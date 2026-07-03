'use client'

import { useState, useEffect } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { StatsCards } from '@/components/stats-cards'
import { UsersTable } from '@/components/users-table'
import { GroupsTable } from '@/components/groups-table'
import { BotInstancesTable } from '@/components/bot-instances-table'
import { RecentTurnos } from '@/components/recent-turnos'
import { UserModal } from '@/components/user-modal'
import { GroupModal } from '@/components/group-modal'
import { BotInstanceModal } from '@/components/bot-instance-modal'
import { AdminNav } from '@/components/admin-nav'
import { MobileMenu } from '@/components/mobile-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Bot, LogOut, Plus, Users, FolderOpen, LayoutDashboard } from 'lucide-react'
import { useNotifyServiceWorker } from '@/app/hooks/use-notify-sw'

const fetcher = (url: string) => fetch(url).then(res => res.json())

const periodoLabels: Record<string, string> = {
  semana: 'Semana',
  mes: 'Mes',
  año: 'Año',
}

export default function AdminPage() {
  const router = useRouter()
  const [userModalOpen, setUserModalOpen] = useState(false)
  const [groupModalOpen, setGroupModalOpen] = useState(false)
  const [botModalOpen, setBotModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [editingGroup, setEditingGroup] = useState<any>(null)
  const [editingBot, setEditingBot] = useState<any>(null)
  const [periodo, setPeriodo] = useState('semana')

  const { data: userData, error: userError, mutate: mutateUser } = useSWR('/api/auth/me', fetcher)

  useNotifyServiceWorker(userData)

  const { data: statsData, mutate: mutateStats } = useSWR(`/api/stats?periodo=${periodo}`, fetcher)
  const { data: usersData, mutate: mutateUsers } = useSWR('/api/usuarios', fetcher)
  const { data: groupsData, mutate: mutateGroups } = useSWR('/api/grupos', fetcher)
  const { data: botInstancesData, mutate: mutateBotInstances } = useSWR('/api/bot-instances', fetcher)

  useEffect(() => {
    if (userError || (userData && !userData.user)) {
      router.push('/login')
      return
    }
    if (userData?.user && userData.user.rol !== 'admin') {
      router.push('/dashboard')
    }
  }, [userData, userError, router])

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_USER_CACHE' })
      }
      if ('caches' in window) {
        const cacheNames = await caches.keys()
        await Promise.all(
          cacheNames
            .filter(name => name.includes('api-user'))
            .map(name => caches.delete(name))
        )
      }
      router.push('/login')
    } catch (error) {
      console.error('Error al cerrar sesión:', error)
      router.push('/login')
    }
  }

  const handleEditUser = (user: any) => {
    setEditingUser(user)
    setUserModalOpen(true)
  }

  const handleEditGroup = (group: any) => {
    setEditingGroup(group)
    setGroupModalOpen(true)
  }

  const handleEditBot = (botInstance: any) => {
    setEditingBot(botInstance)
    setBotModalOpen(true)
  }

  const handleUserModalClose = () => {
    setUserModalOpen(false)
    setEditingUser(null)
  }

  const handleGroupModalClose = () => {
    setGroupModalOpen(false)
    setEditingGroup(null)
  }

  const handleBotModalClose = () => {
    setBotModalOpen(false)
    setEditingBot(null)
  }

  const refreshAll = () => {
    mutateStats()
    mutateUsers()
    mutateGroups()
    mutateBotInstances()
  }

  if (!userData?.user) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-neutral-500">Cargando...</div>
      </div>
    )
  }

  const label = periodoLabels[periodo] || 'Semana'

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Mobile Header */}
          <div className="flex items-center justify-between h-16 lg:hidden">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded flex items-center justify-center bg-center bg-no-repeat bg-contain flex-shrink-0" style={{ backgroundImage: "url('/logo.svg')" }} />
              <h1 className="text-lg font-semibold text-neutral-900">Panel Admin</h1>
            </div>
            <MobileMenu userName={userData.user.nombre} isAdmin={true} />
          </div>

          {/* Desktop Header */}
          <div className="hidden lg:flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded flex items-center justify-center bg-center bg-no-repeat bg-contain" style={{ backgroundImage: "url('/logo.svg')" }} />
              <div>
                <h1 className="text-lg font-semibold text-neutral-900">Panel Admin</h1>
                <p className="text-xs text-neutral-500">Configuración del Sistema</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <AdminNav />
              <div className="h-6 w-px bg-neutral-200" />
              <span className="text-sm text-neutral-600">{userData.user.nombre}</span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                Salir
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        <div className="lg:hidden mb-4">
          <p className="text-sm text-neutral-500">Configuración del Sistema</p>
        </div>

        <StatsCards
          stats={statsData?.stats}
          periodo={periodo}
          onPeriodoChange={setPeriodo}
        />

        <Tabs defaultValue="overview" className="mt-6 sm:mt-8">
          <TabsList className="bg-white border border-neutral-200 w-full sm:w-auto">
            <TabsTrigger value="overview" className="data-[state=active]:bg-neutral-100 text-xs sm:text-sm flex-1 sm:flex-none">
              <LayoutDashboard className="w-4 h-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Resumen</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-neutral-100 text-xs sm:text-sm flex-1 sm:flex-none">
              <Users className="w-4 h-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Usuarios</span>
            </TabsTrigger>
            <TabsTrigger value="groups" className="data-[state=active]:bg-neutral-100 text-xs sm:text-sm flex-1 sm:flex-none">
              <FolderOpen className="w-4 h-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Grupos</span>
            </TabsTrigger>
            <TabsTrigger value="bots" className="data-[state=active]:bg-neutral-100 text-xs sm:text-sm flex-1 sm:flex-none">
              <Bot className="w-4 h-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Bots</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RecentTurnos turnos={statsData?.recentTurnos} />

              <div className="bg-white rounded-lg border border-neutral-200 p-6">
                <h3 className="font-semibold text-neutral-900 mb-4">
                  Estadísticas por Usuario
                  <span className="ml-2 text-xs font-normal text-neutral-400">({label})</span>
                </h3>

                <div className="space-y-3">
                  {statsData?.statsPorUsuario?.map((user: any) => (
                    <div key={user.id} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                      <div>
                        <p className="font-medium text-neutral-900">{user.nombre}</p>
                        <p className="text-xs text-neutral-500">{user.email}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-neutral-900">
                          ${parseFloat(user.ingresos_periodo).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {user.total_grupos} grupos · {parseInt(user.entregas_periodo).toLocaleString('es-MX')} entregas
                        </p>
                      </div>
                    </div>
                  ))}
                  {(!statsData?.statsPorUsuario || statsData.statsPorUsuario.length === 0) && (
                    <p className="text-neutral-500 text-sm text-center py-4">No hay usuarios registrados</p>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="users" className="mt-6">
            <div className="bg-white rounded-lg border border-neutral-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-neutral-200">
                <h3 className="font-semibold text-neutral-900">Gestión de Usuarios</h3>
                <Button size="sm" onClick={() => setUserModalOpen(true)} className="w-full sm:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Nuevo Usuario
                </Button>
              </div>
              <UsersTable
                users={usersData?.usuarios || []}
                onEdit={handleEditUser}
                onRefresh={refreshAll}
              />
            </div>
          </TabsContent>

          <TabsContent value="groups" className="mt-6">
            <div className="bg-white rounded-lg border border-neutral-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-neutral-200">
                <h3 className="font-semibold text-neutral-900">Gestión de Grupos</h3>
                <Button size="sm" onClick={() => setGroupModalOpen(true)} className="w-full sm:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Nuevo Grupo
                </Button>
              </div>
              <GroupsTable
                groups={groupsData?.grupos || []}
                onEdit={handleEditGroup}
                onRefresh={refreshAll}
              />
            </div>
          </TabsContent>

          <TabsContent value="bots" className="mt-6">
            <div className="bg-white rounded-lg border border-neutral-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-neutral-200">
                <h3 className="font-semibold text-neutral-900">Gestion de Bots</h3>
                <Button size="sm" onClick={() => setBotModalOpen(true)} className="w-full sm:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Nuevo Bot
                </Button>
              </div>
              <BotInstancesTable
                botInstances={botInstancesData?.botInstances || []}
                onEdit={handleEditBot}
                onRefresh={refreshAll}
              />
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <UserModal
        open={userModalOpen}
        onClose={handleUserModalClose}
        user={editingUser}
        onSuccess={refreshAll}
      />

      <GroupModal
        open={groupModalOpen}
        onClose={handleGroupModalClose}
        group={editingGroup}
        users={usersData?.usuarios?.filter((u: any) => u.rol === 'usuario') || []}
        botInstances={botInstancesData?.botInstances || []}
        onSuccess={refreshAll}
      />

      <BotInstanceModal
        open={botModalOpen}
        onClose={handleBotModalClose}
        botInstance={editingBot}
        users={usersData?.usuarios || []}
        onSuccess={refreshAll}
      />
    </div>
  )
}
