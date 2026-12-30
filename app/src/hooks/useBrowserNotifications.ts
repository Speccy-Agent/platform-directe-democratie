import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import {
  normalizeNotificationPreferences,
  type NotificatieType,
} from '@/lib/notificationPreferences'

export type NotificationPermission = 'default' | 'granted' | 'denied'

/**
 * Browsernotificaties.
 *
 * De keuzes per soort melding staan in de voorkeuren van het profiel, net als
 * de mailvoorkeuren. Zo kiest een gebruiker per soort melding tussen e-mail,
 * browser, of beide. Vóór deze wijziging stonden de browserkeuzes alleen in
 * localStorage, per browser; die zijn bij het inloggen overgezet.
 *
 * Deze hook vraagt alleen nog de toestemming van de browser en toont de
 * meldingen.
 */
export const useBrowserNotifications = () => {
  const { user, userProfile } = useAuth()
  const [permission, setPermission] = useState<NotificationPermission>('default')

  // Check browser notification support and current permission
  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission as NotificationPermission)
    }
  }, [])

  const voorkeuren = useMemo(
    () => normalizeNotificationPreferences(userProfile?.notification_preferences),
    [userProfile?.notification_preferences],
  )

  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (!('Notification' in window)) {
      console.warn('Browser does not support notifications')
      return 'denied'
    }

    if (Notification.permission === 'granted') {
      setPermission('granted')
      return 'granted'
    }

    const result = await Notification.requestPermission()
    setPermission(result as NotificationPermission)
    return result as NotificationPermission
  }, [])

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (permission !== 'granted') {
      return null
    }

    const notification = new Notification(title, {
      icon: '/lovable-uploads/4a1b0442-fcd0-4644-8126-4531fd3e08d7.png',
      badge: '/lovable-uploads/4a1b0442-fcd0-4644-8126-4531fd3e08d7.png',
      ...options
    })

    // Auto close after 5 seconds
    setTimeout(() => {
      notification.close()
    }, 5000)

    return notification
  }, [permission])

  /**
   * Moet deze soort melding als browsermelding verschijnen?
   *
   * De voorkeur komt uit het profiel van de gebruiker. De toestemming van de
   * browser blijft leidend: zonder toestemming kan er niets getoond worden.
   */
  const shouldShowNotification = useCallback(
    (notificationType: NotificatieType): boolean => {
      if (permission !== 'granted') return false
      return voorkeuren[notificationType]?.browser === true
    },
    [permission, voorkeuren],
  )

  return {
    permission,
    voorkeuren,
    isSupported: 'Notification' in window,
    requestPermission,
    showNotification,
    shouldShowNotification,
  }
}
