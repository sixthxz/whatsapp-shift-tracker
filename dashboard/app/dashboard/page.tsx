'use client'

import { useState, useEffect } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { ClientStatsCards } from '@/components/client-stats-cards'
import { TurnosTable } from '@/components/turnos-table'
import { TurnoDetailModal } from '@/components/turno-detail-modal'
import { GroupSelector } from '@/components/group-selector'
import { DateFilter } from '@/components/date-filter'
import { IncomeChart } from '@/components/income-chart'
import { AdminNav } from '@/components/admin-nav'
import { MobileMenu } from '@/components/mobile-menu'
import { Pagination, PaginationInfo } from '@/components/ui/pagination'
import { Button } from '@/components/ui/button'
import { LogOut, Download } from 'lucide-react'
import { useNotifyServiceWorker } from '@/app/hooks/use-notify-sw'

const fetcher = (url: string) =>
  fetch(url).then(res => {
    if (!res.ok && res.status === 503) throw new Error('offline')
    return res.json()
  })

export default function DashboardPage() {
  const router = useRouter()
  const [selectedGrupo, setSelectedGrupo] = useState<string>('')
  const [selectedGrupoChart, setSelectedGrupoChart] = useState<string>('all')
  const [fechaDesde, setFechaDesde] = useState<string>('')
  const [fechaHasta, setFechaHasta] = useState<string>('')
  const [selectedTurno, setSelectedTurno] = useState<string | null>(null)
  const [turnoModalOpen, setTurnoModalOpen] = useState(false)
  const [periodo, setPeriodo] = useState('semana')
  const [chartPeriodo, setChartPeriodo] = useState('7')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 6

  const { data: userData, error: userError } = useSWR('/api/auth/me', fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  useNotifyServiceWorker(userData)

  const { data: statsData } = useSWR(`/api/stats?periodo=${periodo}`, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  const { data: gruposData } = useSWR('/api/grupos', fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  const chartUrl = `/api/income-chart?dias=${chartPeriodo}${selectedGrupoChart && selectedGrupoChart !== 'all' ? `&grupo_id=${selectedGrupoChart}` : ''}`
  const { data: chartData } = useSWR(chartUrl, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  const turnosUrl = `/api/turnos?${new URLSearchParams({
    ...(selectedGrupo && { grupo_id: selectedGrupo }),
    ...(fechaDesde && { fecha_desde: fechaDesde }),
    ...(fechaHasta && { fecha_hasta: fechaHasta }),
    estado: 'cerrado',
    page: currentPage.toString(),
    limit: itemsPerPage.toString(),
  }).toString()}`

  const { data: turnosData, isLoading: turnosLoading } = useSWR(turnosUrl, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })

  useEffect(() => {
    setCurrentPage(1)
  }, [selectedGrupo, fechaDesde, fechaHasta])

  useEffect(() => {
    if (userError && !userData) router.push('/login')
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
    } catch {
      router.push('/login')
    }
  }

  const handleViewTurno = (turnoId: string) => {
    setSelectedTurno(turnoId)
    setTurnoModalOpen(true)
  }

  const handleExport = () => {
    const params = new URLSearchParams({
      ...(selectedGrupo && { grupo_id: selectedGrupo }),
      ...(fechaDesde && { fecha_desde: fechaDesde }),
      ...(fechaHasta && { fecha_hasta: fechaHasta }),
    })
    window.location.href = `/api/export?${params.toString()}`
  }

  if (!userData?.user) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-neutral-500">Cargando...</div>
      </div>
    )
  }

  const isAdmin = userData.user.rol === 'admin'

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Mobile header */}
          <div className="flex items-center justify-between h-16 lg:hidden">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="w-10 h-10 rounded flex items-center justify-center bg-center bg-no-repeat bg-contain flex-shrink-0" style={{ backgroundImage: "url('/logo.svg')" }} />
              <h1 className="text-lg font-semibold text-neutral-900">Dashboard</h1>
            </div>
            <MobileMenu userName={userData.user.nombre} isAdmin={isAdmin} />
          </div>

          {/* Desktop header */}
          <div className="hidden lg:flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded flex items-center justify-center bg-center bg-no-repeat bg-contain" style={{ backgroundImage: "url('/logo.svg')" }} />
              <div>
                <h1 className="text-lg font-semibold text-neutral-900">Dashboard</h1>
                <p className="text-xs text-neutral-500">Análisis y Reportes</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {isAdmin && (
                <>
                  <AdminNav />
                  <div className="h-6 w-px bg-neutral-200" />
                </>
              )}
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
        <div className="lg:hidden mb-4 flex items-center justify-between gap-2">
          <p className="text-sm text-neutral-500">Análisis y Reportes</p>
          <ClientStatsCards
            stats={statsData?.stats}
            periodo={periodo}
            onPeriodoChange={setPeriodo}
            mobileOnly
          />
        </div>

        <ClientStatsCards
          stats={statsData?.stats}
          periodo={periodo}
          onPeriodoChange={setPeriodo}
        />

        <div className="mt-6 sm:mt-8 bg-white rounded-lg border border-neutral-200">
          <div className="p-4 border-b border-neutral-200">
            <div className="flex flex-col gap-4">
              <h3 className="font-semibold text-neutral-900">Turnos Cerrados</h3>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <GroupSelector
                  grupos={gruposData?.grupos || []}
                  value={selectedGrupo}
                  onChange={setSelectedGrupo}
                />
                <DateFilter
                  fechaDesde={fechaDesde}
                  fechaHasta={fechaHasta}
                  onFechaDesdeChange={setFechaDesde}
                  onFechaHastaChange={setFechaHasta}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExport}
                  className="w-full sm:w-auto"
                  disabled={!navigator.onLine}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Exportar CSV
                </Button>
              </div>
            </div>
          </div>

          <TurnosTable
            turnos={turnosData?.turnos || []}
            onViewDetail={handleViewTurno}
            isLoading={turnosLoading}
          />

          {turnosData?.pagination && (
            <div className="p-4 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <PaginationInfo
                currentPage={turnosData.pagination.page}
                totalPages={turnosData.pagination.totalPages}
                totalItems={turnosData.pagination.total}
                itemsPerPage={itemsPerPage}
              />
              <Pagination
                currentPage={turnosData.pagination.page}
                totalPages={turnosData.pagination.totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>

        <div className="mt-6 sm:mt-8">
          <IncomeChart
            data={chartData?.data}
            periodo={chartPeriodo}
            onPeriodoChange={setChartPeriodo}
            grupos={gruposData?.grupos || []}
            selectedGrupo={selectedGrupoChart}
            onGrupoChange={setSelectedGrupoChart}
          />
        </div>

        {/* Hidden on mobile — redundant with Turnos Cerrados list */}
        <div className="hidden lg:block mt-6 sm:mt-8 bg-white rounded-lg border border-neutral-200 p-6">
          <h3 className="font-semibold text-neutral-900 mb-4">Actividad Reciente</h3>
          <div className="space-y-3">
            {statsData?.recentTurnos?.slice(0, 5).map((turno: any) => (
              <div
                key={turno.id}
                className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0"
              >
                <div>
                  <p className="font-medium text-neutral-900">{turno.grupo_nombre}</p>
                  <p className="text-xs text-neutral-500">{new Date(turno.fecha).toLocaleDateString('es-MX')}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-neutral-900">{turno.total_fotos} entregas</p>
                  <p className="text-xs text-neutral-500">${parseFloat(turno.monto_calculado).toFixed(2)}</p>
                </div>
              </div>
            ))}
            {(!statsData?.recentTurnos || statsData.recentTurnos.length === 0) && (
              <p className="text-neutral-500 text-sm text-center py-4">No hay actividad reciente</p>
            )}
          </div>
        </div>
      </main>

      <TurnoDetailModal
        open={turnoModalOpen}
        onClose={() => {
          setTurnoModalOpen(false)
          setSelectedTurno(null)
        }}
        turnoId={selectedTurno}
      />
    </div>
  )
}