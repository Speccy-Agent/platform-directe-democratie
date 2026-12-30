import { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'
import { toast } from 'sonner'
import { ProfileFormData, NotificationPreferences } from './ProfileFormData'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  migreerLokaleBrowserInstellingen,
} from '@/lib/notificationPreferences'
import { UserProfile } from '@/contexts/AuthContext'
import { useMunicipalities, resolveMunicipalityName } from '@/hooks/useMunicipalities'
import { showErrorToast } from '@/lib/apiError'

/** Lees JSON uit localStorage. Kapotte inhoud levert null op. */
function safeParse(tekst: string): unknown {
  try {
    return JSON.parse(tekst)
  } catch {
    return null
  }
}

export const useProfileData = (user: any, userProfile: UserProfile | null, refreshProfile: () => Promise<void>) => {
  const { municipalities } = useMunicipalities()
  const [formData, setFormData] = useState<ProfileFormData>({
    username: '',
    full_name: '',
    display_name: '',
    bio: '',
    gemeente: '',
    phone_number: '',
    date_of_birth: '',
    terms_accepted: false,
    profile_slug: '',
    bluesky_handle: '',
    mastodon_handle: '',
    twitter_handle: '',
    linkedin_handle: ''
  })
  
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(
    { ...DEFAULT_NOTIFICATION_PREFERENCES },
  )
  
  const [isSaving, setIsSaving] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  // De notificatievoorkeuren hebben een eigen opslagknop. Die mag alleen
  // verschijnen als er echt iets in de notificatievoorkeuren is gewijzigd,
  // los van de overige profielvelden.
  const [hasUnsavedNotificationChanges, setHasUnsavedNotificationChanges] = useState(false)

  useEffect(() => {
    console.log('useProfileData: userProfile changed:', userProfile)
    if (userProfile) {
      const newFormData: ProfileFormData = {
        username: userProfile.username || '',
        full_name: userProfile.full_name || '',
        display_name: userProfile.display_name || '',
        bio: userProfile.bio || '',
        gemeente: userProfile.gemeente || '',
        phone_number: userProfile.phone_number || '',
        date_of_birth: userProfile.date_of_birth || '',
        terms_accepted: userProfile.terms_accepted || false,
        profile_slug: userProfile.profile_slug || '',
        bluesky_handle: userProfile.bluesky_handle || '',
        mastodon_handle: userProfile.mastodon_handle || '',
        twitter_handle: userProfile.twitter_handle || '',
        linkedin_handle: userProfile.linkedin_handle || ''
      }
      console.log('useProfileData: setting form data:', newFormData)
      setFormData(newFormData)
      
      // De notificatievoorkeuren staan per soort melding per kanaal
      // (e-mail of browser). Oude profielen hebben nog kale booleans; die
      // worden hier omgezet.
      const opgeslagen = userProfile.notification_preferences
      const lokaal = user?.id
        ? localStorage.getItem(`browserNotifications_${user.id}`)
        : null
      const lokaleInstellingen = lokaal ? safeParse(lokaal) : null
      const { voorkeuren, gemigreerd } = migreerLokaleBrowserInstellingen(
        opgeslagen,
        lokaleInstellingen,
      )
      setNotificationPreferences(voorkeuren)

      // De lokale browserkeuzes verhuizen naar het profiel, zodat ze op
      // alle apparaten hetzelfde zijn. Dat gebeurt één keer.
      if (gemigreerd && user?.id) {
        localStorage.removeItem(`browserNotifications_${user.id}`)
        void supabase
          .from('profiles')
          .update({ notification_preferences: voorkeuren as any })
          .eq('id', user.id)
          .then(() => refreshProfile())
          .catch(() => {
            /* de migratie is niet urgent; de volgende keer gaat het opnieuw */
          })
      }
      
      setHasUnsavedChanges(false)
      setHasUnsavedNotificationChanges(false)
    }
  }, [userProfile])

  // Zorg dat de gemeente in het formulier altijd de canonieke naam is
  // (ook als er ooit een slug opgeslagen is).
  useEffect(() => {
    if (!municipalities.length || !formData.gemeente) return
    const canonical = resolveMunicipalityName(formData.gemeente, municipalities)
    if (canonical !== formData.gemeente) {
      setFormData(prev => ({ ...prev, gemeente: canonical }))
    }
  }, [municipalities, formData.gemeente])

  const handleFieldChange = (field: string, value: any) => {
    console.log('useProfileData: field changed:', field, value)
    setFormData(prev => ({ ...prev, [field]: value }))
    setHasUnsavedChanges(true)
  }

  const handleNotificationPreferencesChange = (preferences: NotificationPreferences) => {
    console.log('useProfileData: notification preferences changed:', preferences)
    setNotificationPreferences(preferences)
    setHasUnsavedNotificationChanges(true)
  }

  const handleSaveProfile = async () => {
    setIsSaving(true)
    try {
      // De gemeente wordt altijd als canonieke naam opgeslagen (niet als slug).
      // Leeg laten: de server weigert een onbekende (of lege) gemeente.
      const gemeente = resolveMunicipalityName(formData.gemeente, municipalities) || undefined

      const { error } = await supabase
        .from('profiles')
        .update({
          username: formData.username,
          full_name: formData.full_name,
          display_name: formData.display_name,
          bio: formData.bio,
          gemeente: gemeente,
          phone_number: formData.phone_number,
          date_of_birth: formData.date_of_birth,
          profile_slug: formData.profile_slug,
          bluesky_handle: formData.bluesky_handle,
          mastodon_handle: formData.mastodon_handle,
          twitter_handle: formData.twitter_handle,
          linkedin_handle: formData.linkedin_handle
        })
        .eq('id', user?.id)

      if (error) {
        // De server handhaaft de 30-dagenregel voor de gemeente en geeft
        // daarvoor een Nederlandse melding (403). Die tonen we.
        console.error('Error updating profile:', error)
        showErrorToast(error, 'Fout bij het bijwerken van profiel')
      } else {
        toast.success('Profiel succesvol bijgewerkt')
        setHasUnsavedChanges(false)
        await refreshProfile()
      }
    } catch (error: unknown) {
      console.error('Error updating profile:', error)
      showErrorToast(error, 'Fout bij het bijwerken van profiel')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveNotificationPreferences = async () => {
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ notification_preferences: notificationPreferences as any })
        .eq('id', user?.id)

      if (error) {
        console.error('Error updating notification preferences:', error)
        toast.error('Fout bij het bijwerken van notificatie voorkeuren')
      } else {
        toast.success('Notificatie voorkeuren bijgewerkt')
        setHasUnsavedNotificationChanges(false)
        await refreshProfile()
      }
    } catch (error) {
      console.error('Error updating notification preferences:', error)
      toast.error('Fout bij het bijwerken van notificatie voorkeuren')
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveTerms = async () => {
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ terms_accepted: formData.terms_accepted })
        .eq('id', user?.id)

      if (error) {
        console.error('Error updating terms:', error)
        toast.error('Fout bij het bijwerken van voorwaarden')
      } else {
        toast.success('Voorwaarden succesvol bijgewerkt')
        await refreshProfile()
      }
    } catch (error) {
      console.error('Error updating terms:', error)
      toast.error('Fout bij het bijwerken van voorwaarden')
    } finally {
      setIsSaving(false)
    }
  }

  const handleAvatarUpload = async (url: string) => {
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('id', user?.id)

      if (error) {
        console.error('Error updating avatar:', error)
        toast.error('Fout bij het uploaden van avatar')
      } else {
        toast.success('Avatar bijgewerkt')
        await refreshProfile()
      }
    } catch (error) {
      console.error('Error updating avatar:', error)
      toast.error('Fout bij het uploaden van avatar')
    } finally {
      setIsSaving(false)
    }
  }

  return {
    formData,
    notificationPreferences,
    isSaving,
    hasUnsavedChanges,
    hasUnsavedNotificationChanges,
    handleFieldChange,
    handleNotificationPreferencesChange,
    handleSaveProfile,
    handleSaveNotificationPreferences,
    handleSaveTerms,
    handleAvatarUpload
  }
}
