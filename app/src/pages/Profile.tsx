
import React, { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import WelcomeMessage from '@/components/WelcomeMessage'
import { BlockedAccountNotification } from '@/components/BlockedAccountNotification'
import { UnverifiedEmailNotification } from '@/components/UnverifiedEmailNotification'
import { ProfileMainContent } from '@/components/profile/ProfileMainContent'
import { ProfileSidebar } from '@/components/profile/ProfileSidebar'
import { useProfileData } from '@/components/profile/useProfileData'
import { useCanChangeGemeente } from '@/hooks/useMunicipalities'

const Profile = () => {
  const { user, userProfile, loading, refreshProfile, canVote, canCommentOrSubmitMotion } = useAuth()
  const [searchParams] = useSearchParams()
  const isWelcome = searchParams.get('welcome') === 'true'
  const [showWelcome, setShowWelcome] = useState(isWelcome)
  const { canChange: canChangeGemeente } = useCanChangeGemeente(user?.id)
  
  const {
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
  } = useProfileData(user, userProfile, refreshProfile)

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        {showWelcome && <WelcomeMessage show={showWelcome} onClose={() => setShowWelcome(false)} />}
        
        <BlockedAccountNotification />
        <UnverifiedEmailNotification />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <ProfileMainContent
            formData={formData}
            notificationPreferences={notificationPreferences}
            hasUnsavedChanges={hasUnsavedChanges}
            hasUnsavedNotificationChanges={hasUnsavedNotificationChanges}
            isSaving={isSaving}
            userProfile={userProfile}
            userEmail={user?.email || ''}
            userId={user?.id || ''}
            canChangeGemeente={canChangeGemeente}
            onFieldChange={handleFieldChange}
            onNotificationPreferencesChange={handleNotificationPreferencesChange}
            onSaveProfile={handleSaveProfile}
            onSaveNotificationPreferences={handleSaveNotificationPreferences}
            onSaveTerms={handleSaveTerms}
            onAvatarUpload={handleAvatarUpload}
            onProfileUpdate={refreshProfile}
          />

          <ProfileSidebar
            canCommentOrSubmitMotion={canCommentOrSubmitMotion}
            canVote={canVote}
          />
        </div>
      </div>
    </div>
  )
}

export default Profile
