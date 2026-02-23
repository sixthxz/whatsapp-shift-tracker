'use client'

import { useEffect } from 'react'

/**
 * Notifies the Service Worker when the user authenticates,
 * triggering pre-cache of pages needed for offline use.
 */
export function useNotifyServiceWorker(userData: any) {
  useEffect(() => {
    if (!userData?.user) return

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'USER_AUTHENTICATED',
        rol: userData.user.rol,
      })
    }
  }, [userData])
}