
import React from 'react'
import UserActivities from '@/components/UserActivities'
import { ProfileStatusCard } from '@/components/ProfileStatusCard'
import { useAuth } from '@/contexts/AuthContext'

interface ProfileSidebarProps {
  canCommentOrSubmitMotion: () => boolean
  canVote: () => boolean
}

export const ProfileSidebar: React.FC<ProfileSidebarProps> = ({
  canCommentOrSubmitMotion,
  canVote
}) => {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <ProfileStatusCard
        canCommentOrSubmitMotion={canCommentOrSubmitMotion}
        canVote={canVote}
      />
      
      <UserActivities userId={user?.id} />
    </div>
  )
}
