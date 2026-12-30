
import React, { useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import MunicipalitySelect from '@/components/MunicipalitySelect'
import { WYSIWYGAvatarUpload } from '@/components/WYSIWYGAvatarUpload'
import { NotificationSettingsSection } from '@/components/NotificationSettingsSection'
import { PasswordChangeSection } from '@/components/profile/PasswordChangeSection'
import { PrivacySettingsSection } from '@/components/PrivacySettingsSection'
import { AccountDataSection } from '@/components/AccountDataSection'
import SocialMediaSection from '@/components/SocialMediaSection'
import { ProfileFormData, NotificationPreferences } from './ProfileFormData'
import { Link, ExternalLink, Copy, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

interface ProfileMainContentProps {
  formData: ProfileFormData
  notificationPreferences: NotificationPreferences
  hasUnsavedChanges: boolean
  /** Er zijn onopgeslagen wijzigingen in de notificatievoorkeuren. */
  hasUnsavedNotificationChanges: boolean
  isSaving: boolean
  userProfile: any
  userEmail: string
  userId: string
  canChangeGemeente: boolean
  onFieldChange: (field: keyof ProfileFormData, value: string) => void
  onNotificationPreferencesChange: (prefs: NotificationPreferences) => void
  onSaveProfile: () => void
  onSaveNotificationPreferences: () => void
  onSaveTerms: () => void
  onAvatarUpload: (url: string) => void
  onProfileUpdate: () => void
}

export const ProfileMainContent: React.FC<ProfileMainContentProps> = ({
  formData,
  notificationPreferences,
  hasUnsavedChanges,
  hasUnsavedNotificationChanges,
  isSaving,
  userProfile,
  userEmail,
  userId,
  canChangeGemeente,
  onFieldChange,
  onNotificationPreferencesChange,
  onSaveProfile,
  onSaveNotificationPreferences,
  onSaveTerms,
  onAvatarUpload,
  onProfileUpdate
}) => {
  const navigate = useNavigate()

  // De afmeldlink in mails gaat naar /profiel#notificaties. De React-pagina
  // laadt later dan de hash, dus scroll zelf naar het notificatieblok.
  useEffect(() => {
    if (window.location.hash !== '#notificaties') return
    const timer = window.setTimeout(() => {
      document.getElementById('notificaties')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="lg:col-span-2 space-y-6">
      {/* Profile Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <WYSIWYGAvatarUpload
                currentAvatarUrl={userProfile?.avatar_url}
                onAvatarUpdate={(url) => {
                  onAvatarUpload(url)
                  onProfileUpdate()
                }}
                userId={userId}
                size="md"
              />
              Profiel Informatie
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const slug = formData.profile_slug || formData.username || userId
                navigate(`/profiel/${slug}`)
              }}
              className="flex items-center gap-2"
            >
              <User className="w-4 h-4" />
              Publieke Profiel
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="full_name">Volledige naam</Label>
            <Input
              id="full_name"
              value={formData.full_name}
              onChange={(e) => onFieldChange('full_name', e.target.value)}
              placeholder="Voor- en achternaam"
            />
          </div>

          <div>
            <Label htmlFor="username">Gebruikersnaam</Label>
            <Input
              id="username"
              value={formData.username}
              onChange={(e) => onFieldChange('username', e.target.value)}
              placeholder="Gebruikersnaam"
            />
          </div>

          <div>
            <Label htmlFor="email">E-mailadres</Label>
            <Input
              id="email"
              type="email"
              value={userEmail}
              disabled
              className="bg-gray-100 dark:bg-surface"
            />
            <p className="text-sm text-muted-foreground mt-1">
              E-mailadres kan niet worden gewijzigd
            </p>
          </div>

          <div>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={formData.bio}
              onChange={(e) => onFieldChange('bio', e.target.value)}
              placeholder="Vertel iets over jezelf..."
              rows={3}
            />
          </div>

          <div>
            <Label htmlFor="gemeente">Gemeente</Label>
            <MunicipalitySelect
              value={formData.gemeente}
              onValueChange={(value) => onFieldChange('gemeente', value)}
              disabled={!canChangeGemeente}
            />
            <p className="text-sm text-muted-foreground mt-1">
              {canChangeGemeente 
                ? "Je kunt je gemeente een keer in de 30 dagen wijzigen om fraude te voorkomen"
                : "Je hebt je gemeente recent gewijzigd. Je kunt dit weer doen over 30 dagen om fraude te voorkomen"
              }
            </p>
          </div>

          <div>
            <Label htmlFor="profile_slug">Publieke profiel URL</Label>
            <div className="flex space-x-2">
              <Input
                id="profile_slug"
                value={formData.profile_slug}
                onChange={(e) => onFieldChange('profile_slug', e.target.value)}
                placeholder={formData.username || "gebruikersnaam"}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const slug = formData.profile_slug || formData.username || userId
                  const url = `${window.location.origin}/profiel/${slug}`
                  navigator.clipboard.writeText(url)
                  toast.success('URL gekopieerd!')
                }}
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Jouw publieke profiel: /profiel/{formData.profile_slug || formData.username || 'gebruikersnaam'}
            </p>
          </div>

          {hasUnsavedChanges && (
            <Button onClick={onSaveProfile} disabled={isSaving} className="w-full">
              {isSaving ? 'Opslaan...' : 'Wijzigingen Opslaan'}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Social Media Section */}
      <SocialMediaSection 
        profile={{
          ...userProfile,
          bluesky_handle: formData.bluesky_handle,
          mastodon_handle: formData.mastodon_handle,
          twitter_handle: formData.twitter_handle,
          linkedin_handle: formData.linkedin_handle
        }}
        isOwnProfile={true}
        onProfileUpdate={onProfileUpdate}
      />

      {/* Notification Settings */}
      <div id="notificaties" className="scroll-mt-24">
        <NotificationSettingsSection
          notificationPreferences={notificationPreferences}
          onPreferencesChange={onNotificationPreferencesChange}
          isSaving={isSaving}
          onSave={onSaveNotificationPreferences}
          hasUnsavedChanges={hasUnsavedNotificationChanges}
        />
      </div>

      {/* Wachtwoord */}
      <PasswordChangeSection />

      {/* Privacy Settings */}
      <PrivacySettingsSection
        formData={formData}
        isSaving={isSaving}
        onFieldChange={onFieldChange}
        onSaveTerms={onSaveTerms}
      />

      {/* AVG: gegevens downloaden of account verwijderen */}
      <AccountDataSection />
    </div>
  )
}
