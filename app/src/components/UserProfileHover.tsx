
import React, { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { UserBadge } from '@/components/UserBadge'
import { User, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

interface UserProfileData {
  id: string
  display_name?: string
  full_name?: string
  username?: string
  user_role: string
  gemeente: string
  party_name?: string
  bio?: string
  avatar_url?: string
  profile_slug?: string
}

interface UserProfileHoverProps {
  userId: string
  children: React.ReactNode
  className?: string
}

export const UserProfileHover: React.FC<UserProfileHoverProps> = ({ 
  userId, 
  children, 
  className 
}) => {
  const [profile, setProfile] = useState<UserProfileData | null>(null)
  const [loading, setLoading] = useState(false)

  const fetchProfile = async () => {
    if (loading || profile) return
    
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, full_name, username, user_role, gemeente, party_name, bio, avatar_url, profile_slug')
        .eq('id', userId)
        .single()

      if (!error && data && data.user_role !== 'admin') {
        setProfile(data)
      }
    } catch (err) {
      console.error('Error fetching profile for hover:', err)
    } finally {
      setLoading(false)
    }
  }

  if (!profile) {
    return (
      <span 
        className={className}
        onMouseEnter={fetchProfile}
      >
        {children}
      </span>
    )
  }

  const displayName = profile.display_name || profile.full_name || profile.username || 'Gebruiker'
  
  // Determine the profile URL - prefer profile_slug, then username, then userId
  const profileUrl = profile.profile_slug 
    ? `/profiel/${profile.profile_slug}`
    : profile.username 
    ? `/profiel/${profile.username}`
    : `/profiel/user/${userId}`

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <Link 
          to={profileUrl} 
          className={`hover:underline ${className}`}
          onMouseEnter={fetchProfile}
        >
          {children}
        </Link>
      </HoverCardTrigger>
      <HoverCardContent className="w-80">
        <div className="flex space-x-4">
          <Avatar className="h-12 w-12">
            <AvatarImage src={profile.avatar_url || ''} />
            <AvatarFallback>
              <User className="h-6 w-6" />
            </AvatarFallback>
          </Avatar>
          <div className="space-y-2 flex-1">
            <div>
              <h4 className="text-sm font-semibold">{displayName}</h4>
              <div className="flex items-center gap-2 mt-1">
                <UserBadge role={profile.user_role as any} size="sm" />
                {profile.party_name && (
                  <span className="text-xs text-muted-foreground">
                    {profile.party_name}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" />
              <span>{profile.gemeente}</span>
            </div>
            {profile.bio && (
              <p className="text-xs text-muted-foreground line-clamp-3">
                {profile.bio}
              </p>
            )}
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
