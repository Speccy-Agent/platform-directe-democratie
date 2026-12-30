import React, { useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Bell, Save, Mail, MonitorSmartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { BrowserNotificationSetup } from '@/components/BrowserNotificationSetup'
import { brand } from '@/config/branding'
import {
  NOTIFICATIE_TYPES,
  alleNotificatiesUit,
  type NotificationPreferences,
  type NotificatieKanaal,
  type NotificatieType,
} from '@/lib/notificationPreferences'

interface NotificationSettingsSectionProps {
  notificationPreferences: NotificationPreferences
  onPreferencesChange: (preferences: NotificationPreferences) => void
  isSaving: boolean
  onSave: () => void
  /** Er zijn onopgeslagen wijzigingen in de notificatievoorkeuren. */
  hasUnsavedChanges: boolean
}

/** De instellingen zoals ze in de database staan. */
const NOTIFICATIE_INSTELLINGEN: {
  key: NotificatieType
  label: string
  description: string
  showForRoles?: string[]
}[] = [
  {
    key: 'comment_likes',
    label: 'Likes op je reacties',
    description: 'Ontvang een melding wanneer iemand je reactie een like geeft',
  },
  {
    key: 'comment_replies',
    label: 'Reacties op je reacties',
    description: 'Ontvang een melding wanneer iemand antwoordt op jouw reactie',
  },
  {
    key: 'motion_comments',
    label: 'Reacties op je burgermoties',
    description: 'Ontvang een melding wanneer iemand reageert op je burgermotie',
  },
  {
    key: 'motion_votes',
    label: 'Stemmen op je moties',
    description: 'Ontvang een melding wanneer iemand stemt op je motie',
  },
  {
    key: 'community_comments',
    label: 'Reacties op je communityvragen',
    description: 'Ontvang een melding wanneer iemand reageert op je communityvraag',
  },
  {
    key: 'raads_motion_comments',
    label: 'Reacties op je raadsmoties',
    description: 'Ontvang een melding wanneer iemand reageert op je raadsmotie',
    showForRoles: ['raadslid', 'moderator', 'griffier', 'admin'],
  },
  {
    key: 'deadline_reminders',
    label: 'Deadline herinneringen',
    description: 'Ontvang herinneringen wanneer de deadline van je motie nadert',
  },
  {
    key: 'motion_status_updates',
    label: 'Status updates van moties',
    description: 'Ontvang updates wanneer de status van je motie wijzigt',
  },
  {
    key: 'new_gemeente_motions',
    label: 'Nieuwe moties in je gemeente',
    description: 'Ontvang één keer per dag een bundeling van nieuwe moties in jouw gemeente',
  },
  {
    key: 'weekly_digest',
    label: 'Wekelijkse selectie in je gemeente',
    description: 'Ontvang twee keer per week de drie meest relevante moties uit jouw gemeente',
  },
  {
    key: 'onboarding',
    label: 'Tips voor nieuwkomers',
    description: `Ontvang na een paar dagen een korte uitleg hoe je meedoet op ${brand.name}`,
  },
]

/** Alle kanalen aan of uit. */
function zetAlle(preferences: NotificationPreferences, aan: boolean): NotificationPreferences {
  const uit: NotificationPreferences = { ...preferences }
  for (const type of NOTIFICATIE_TYPES) {
    uit[type] = { email: aan, browser: aan }
  }
  return uit
}

export const NotificationSettingsSection: React.FC<NotificationSettingsSectionProps> = ({
  notificationPreferences,
  onPreferencesChange,
  isSaving,
  onSave,
  hasUnsavedChanges,
}) => {
  const { userRole } = useAuth()
  // Wat de schuifjes waren voordat iemand alles uitzette. Zo komt de
  // eigen keuze terug als iemand alles weer aanzet.
  const voorheen = useRef<NotificationPreferences | null>(null)

  const handleToggle = (type: NotificatieType, kanaal: NotificatieKanaal, waarde: boolean) => {
    onPreferencesChange({
      ...notificationPreferences,
      [type]: { ...notificationPreferences[type], [kanaal]: waarde },
    })
  }

  const allesAan = !alleNotificatiesUit(notificationPreferences)

  const handleMasterToggle = (aan: boolean) => {
    if (!aan) {
      voorheen.current = notificationPreferences
      onPreferencesChange(zetAlle(notificationPreferences, false))
      return
    }
    onPreferencesChange(voorheen.current ?? zetAlle(notificationPreferences, true))
    voorheen.current = null
  }

  const zichtbaar = NOTIFICATIE_INSTELLINGEN.filter(
    (instelling) => !instelling.showForRoles || instelling.showForRoles.includes(userRole || ''),
  )

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              <CardTitle>Notificaties</CardTitle>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="alle-notificaties" className="text-sm text-muted-foreground">
                  Alle meldingen
                </Label>
                <Switch
                  id="alle-notificaties"
                  checked={allesAan}
                  onCheckedChange={handleMasterToggle}
                  disabled={isSaving}
                />
              </div>
              {hasUnsavedChanges && (
                <Button onClick={onSave} disabled={isSaving} size="sm">
                  <Save className="w-4 h-4 mr-2" />
                  {isSaving ? 'Opslaan...' : 'Opslaan'}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="hidden sm:grid grid-cols-[1fr_auto_auto] gap-x-6 items-center text-xs uppercase tracking-wide text-muted-foreground">
            <span />
            <span className="flex items-center gap-1.5 w-24 justify-center">
              <Mail className="w-3.5 h-3.5" /> E-mail
            </span>
            <span className="flex items-center gap-1.5 w-28 justify-center">
              <MonitorSmartphone className="w-3.5 h-3.5" /> Browser
            </span>
          </div>

          {zichtbaar.map((instelling) => {
            const voorkeur = notificationPreferences[instelling.key]
            return (
              <div
                key={instelling.key}
                className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-x-6 gap-y-3 items-center py-2 border-b border-border/50 last:border-0"
              >
                <div className="flex-1">
                  <Label htmlFor={`${instelling.key}-email`} className="font-medium">
                    {instelling.label}
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    {instelling.description}
                  </p>
                </div>

                <div className="flex items-center justify-start sm:justify-center w-24">
                  <Switch
                    id={`${instelling.key}-email`}
                    aria-label={`${instelling.label} per e-mail`}
                    checked={voorkeur.email}
                    onCheckedChange={(checked) =>
                      handleToggle(instelling.key, 'email', checked)
                    }
                    disabled={isSaving}
                  />
                </div>

                <div className="flex items-center justify-start sm:justify-center w-28">
                  <Switch
                    id={`${instelling.key}-browser`}
                    aria-label={`${instelling.label} in de browser`}
                    checked={voorkeur.browser}
                    onCheckedChange={(checked) =>
                      handleToggle(instelling.key, 'browser', checked)
                    }
                    disabled={isSaving}
                  />
                </div>
              </div>
            )
          })}

          {zichtbaar.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Er zijn geen meldingen voor dit accounttype.
            </p>
          )}
        </CardContent>
      </Card>

      <BrowserNotificationSetup />
    </div>
  )
}
