
import React, { useState, useEffect } from 'react'
import { Bell, X, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useNotifications, useMarkNotificationAsRead, useMarkAllNotificationsAsRead, useUnreadNotificationCount } from '@/hooks/useNotifications'
import { formatDistanceToNow } from 'date-fns'
import { nl } from 'date-fns/locale'
import { useNavigate } from 'react-router-dom'
import { useBrowserNotifications } from '@/hooks/useBrowserNotifications'
import { supabase } from '@/integrations/comotie-api/client'
import { useAuth } from '@/contexts/AuthContext'
import type { NotificatieType } from '@/lib/notificationPreferences'

/**
 * Het meldingstype van de server naar de voorkeur die erbij hoort.
 *
 * De server zet de voorkeur zelf in de metadata, dus die heeft voorrang. Zonder
 * metadata valt de klok terug op dit overzicht.
 */
const TYPE_NAAR_VOORKEUR: Record<string, NotificatieType> = {
  comment_like: 'comment_likes',
  comment_reply: 'comment_replies',
  motion_comment: 'motion_comments',
  motion_vote: 'motion_votes',
  raads_motion_comment: 'raads_motion_comments',
  deadline_reminder: 'deadline_reminders',
  motion_status: 'motion_status_updates',
  motion_online: 'motion_status_updates',
  new_gemeente_motions: 'new_gemeente_motions',
  community_comment: 'community_comments',
  weekly_digest: 'weekly_digest',
  onboarding: 'onboarding',
}

export const NotificationBell = () => {
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: notifications = [] } = useNotifications()
  const { data: unreadCount = 0 } = useUnreadNotificationCount()
  const markAsRead = useMarkNotificationAsRead()
  const markAllAsRead = useMarkAllNotificationsAsRead()
  const { showNotification, shouldShowNotification } = useBrowserNotifications()

  // Nieuwe meldingen ophalen en als browsermelding tonen.
  //
  // Vroeger kwam dit via een realtime-kanaal van Supabase. Nu draait alle
  // data op de eigen API, dus pollen we de meldingen. De eerste keer
  // onthouden we de bestaande meldingen: pas meldingen die daarna
  // verschijnen worden als browsermelding getoond.
  useEffect(() => {
    if (!user) return

    let stopped = false
    const bekendeIds = new Set<string>()
    let eersteRonde = true

    const meldingTonen = (notification: any) => {
      // De server zet in de metadata welke voorkeur bij deze melding hoort.
      // Dat is betrouwbaarder dan het type alleen: een reactie op een
      // raadsmotie hoort bij 'raads_motion_comments' en een reactie op een
      // burgermotie bij 'motion_comments'.
      const uitMetadata = notification.metadata?.voorkeur as NotificatieType | undefined
      const notificationType: NotificatieType | null =
        (uitMetadata && uitMetadata in TYPE_NAAR_VOORKEUR ? uitMetadata : undefined) ??
        TYPE_NAAR_VOORKEUR[notification.type] ??
        null

      if (!notificationType || !shouldShowNotification(notificationType)) return

      const browserNotification = showNotification(notification.title, {
        body: notification.message,
        tag: notification.id,
        data: {
          motionId: notification.related_motion_id,
          commentId: notification.related_comment_id,
          userId: notification.related_user_id
        }
      })

      // Handle notification click
      if (browserNotification) {
        browserNotification.onclick = () => {
          if (notification.related_motion_id) {
            navigate(`/motie/${notification.related_motion_id}`)
          } else if (notification.type === 'profile_updated') {
            navigate('/profiel')
          } else if (notification.type === 'user_verification_needed') {
            navigate('/admin')
          }
          browserNotification.close()
        }
      }
    }

    const controleer = async () => {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(25)

        if (error || stopped || !Array.isArray(data)) return

        if (eersteRonde) {
          // De meldingen die er al waren, tonen we niet als browsermelding.
          data.forEach((n: any) => bekendeIds.add(n.id))
          eersteRonde = false
          return
        }

        for (const melding of data as any[]) {
          if (bekendeIds.has(melding.id)) continue
          bekendeIds.add(melding.id)
          meldingTonen(melding)
        }
      } catch {
        // een mislukte poll is geen probleem; de volgende ronde probeert het opnieuw
      }
    }

    controleer()
    const interval = setInterval(controleer, 20000)

    return () => {
      stopped = true
      clearInterval(interval)
    }
  }, [user, shouldShowNotification, showNotification, navigate])

  const handleNotificationClick = async (notification: any) => {
    if (!notification.read_status) {
      await markAsRead.mutateAsync(notification.id)
    }

    // Navigate based on notification type and related IDs
    if (notification.related_motion_id) {
      navigate(`/motie/${notification.related_motion_id}`)
    } else if (notification.type === 'profile_updated') {
      navigate('/profiel')
    } else if (notification.type === 'user_verification_needed') {
      navigate('/admin')
    }

    setIsOpen(false)
  }

  const handleMarkAllAsRead = async () => {
    await markAllAsRead.mutateAsync()
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="relative hover:scale-105 transform transition-all duration-200"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 glass-medium border-0 shadow-2xl" align="end">
        <div className="bg-transparent border-0">
          <div className="p-4 pb-3 border-b border-white/20">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-ink">Meldingen</h3>
              <div className="flex items-center space-x-2">
                {unreadCount > 0 && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleMarkAllAsRead}
                    className="text-xs"
                  >
                    <CheckCheck className="h-4 w-4 mr-1" />
                    Alles gelezen
                  </Button>
                )}
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setIsOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          <div className="p-0">
            <ScrollArea className="h-96">
              {notifications.length === 0 ? (
                <div className="p-4 text-center text-gray-500">
                  Geen meldingen
                </div>
              ) : (
                <div className="space-y-1">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`p-3 border-b cursor-pointer hover:bg-gray-50 transition-colors ${
                        !notification.read_status ? 'bg-surface2 border-l-4 border-l-petrol' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className={`text-sm font-medium ${!notification.read_status ? 'font-semibold' : ''}`}>
                            {notification.title}
                          </h4>
                          <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                            {notification.message}
                          </p>
                          <p className="text-xs text-ink3 mt-2">
                            {formatDistanceToNow(new Date(notification.created_at), { 
                              addSuffix: true, 
                              locale: nl 
                            })}
                          </p>
                        </div>
                        {!notification.read_status && (
                          <div className="w-2 h-2 bg-surface20 rounded-full mt-1 ml-2 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
