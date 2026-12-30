import React, { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '@/integrations/comotie-api/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { User, MapPin, Calendar, Globe } from 'lucide-react'
import { toast } from 'sonner'
import { UserRole } from '@/contexts/AuthContext'
import { getRoleLabel as getRoleDisplayLabel } from '@/constants/roles'
import SocialMediaSection from '@/components/SocialMediaSection'
import UserActivities from '@/components/UserActivities'

interface PublicUserProfile {
  id: string
  username?: string
  display_name?: string
  full_name?: string
  avatar_url?: string
  bio?: string
  gemeente?: string
  user_role: UserRole
  created_at: string
  updated_at: string
  profile_slug?: string
  bluesky_handle?: string
  mastodon_handle?: string
  twitter_handle?: string
  linkedin_handle?: string
  is_admin: boolean
  canVote: () => boolean
  canCommentOrSubmitMotion: () => boolean
  isBlocked: () => boolean
}

const PublicProfile = () => {
  const { slug, userId } = useParams<{ slug?: string; userId?: string }>()
  const [profile, setProfile] = useState<PublicUserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [activities, setActivities] = useState([])

  useEffect(() => {
    const fetchProfile = async () => {
      const identifier = slug || userId
      if (!identifier) return

      try {
        let data = null
        let error = null

        // First try by profile_slug
        if (slug) {
          const profileSlugResult = await supabase
            .from('profiles')
            .select(`
              id,
              username,
              display_name,
              full_name,
              avatar_url,
              bio,
              gemeente,
              user_role,
              created_at,
              updated_at,
              profile_slug,
              bluesky_handle,
              mastodon_handle,
              twitter_handle,
              linkedin_handle,
              is_admin
            `)
            .eq('profile_slug', slug)
            .maybeSingle()

          if (profileSlugResult.data) {
            data = profileSlugResult.data
          } else {
            // Then try by username
            const usernameResult = await supabase
              .from('profiles')
              .select(`
                id,
                username,
                display_name,
                full_name,
                avatar_url,
                bio,
                gemeente,
                user_role,
                created_at,
                updated_at,
                profile_slug,
                bluesky_handle,
                mastodon_handle,
                twitter_handle,
                linkedin_handle,
                is_admin
              `)
              .eq('username', slug)
              .maybeSingle()

            data = usernameResult.data
            error = usernameResult.error
          }
        } else if (userId) {
          // Direct userId lookup
          const idResult = await supabase
            .from('profiles')
            .select(`
              id,
              username,
              display_name,
              full_name,
              avatar_url,
              bio,
              gemeente,
              user_role,
              created_at,
              updated_at,
              profile_slug,
              bluesky_handle,
              mastodon_handle,
              twitter_handle,
              linkedin_handle,
              is_admin
            `)
            .eq('id', userId)
            .maybeSingle()

          data = idResult.data
          error = idResult.error
        }

        if (error) {
          console.error('Error fetching profile:', error)
          toast.error('Profiel niet gevonden')
          return
        }

        if (!data) {
          toast.error('Profiel niet gevonden')
          return
        }

        // Add methods to the profile object
        const profileWithMethods: PublicUserProfile = {
          ...data,
          canVote: () => false, // Public profiles don't show voting capabilities
          canCommentOrSubmitMotion: () => false, // Public profiles don't show interaction capabilities
          isBlocked: () => false // Public profiles don't show blocked status
        }

        setProfile(profileWithMethods)
      } catch (error) {
        console.error('Error:', error)
        toast.error('Er is een fout opgetreden bij het laden van het profiel')
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [slug, userId])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-surface py-8 animate-fade-in">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-lg">Profiel laden...</div>
          </div>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-surface py-8 animate-fade-in">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-lg">Profiel niet gevonden</div>
          </div>
        </div>
      </div>
    )
  }

  const getRoleLabel = (role: string) => {
    const roleLabels: { [key: string]: string } = {
      admin: 'Administrator'
    }
    return roleLabels[role] || getRoleDisplayLabel(role)
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface py-8 animate-fade-in">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Profile Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="animate-scale-in">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Profiel
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center space-x-4">
                  <Avatar className="h-20 w-20 hover:scale-105 transform transition-all duration-200">
                    <AvatarImage src={profile.avatar_url || ''} />
                    <AvatarFallback>
                      <User className="h-10 w-10" />
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h1 className="text-2xl font-bold">
                      {profile.display_name || profile.full_name || profile.username}
                    </h1>
                    {profile.username && (
                      <p className="text-muted-foreground">@{profile.username}</p>
                    )}
                    <Badge variant="secondary" className="mt-2 hover:scale-105 transform transition-all duration-200">
                      {getRoleLabel(profile.user_role)}
                    </Badge>
                  </div>
                </div>

                {profile.bio && (
                  <div>
                    <h3 className="font-semibold mb-2">Bio</h3>
                    <p className="text-ink2">{profile.bio}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  {profile.gemeente && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-muted-foreground" />
                      <span>{profile.gemeente}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span>Lid sinds {new Date(profile.created_at).toLocaleDateString('nl-NL')}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <SocialMediaSection 
              profile={profile}
              isOwnProfile={false}
              onProfileUpdate={() => {}}
            />
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <UserActivities activities={activities} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default PublicProfile
