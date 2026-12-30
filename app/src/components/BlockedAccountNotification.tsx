
import React from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Ban } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

export const BlockedAccountNotification = () => {
  const { userProfile, isBlocked } = useAuth()

  if (!isBlocked) return null

  return (
    <Alert variant="destructive" className="mb-6">
      <Ban className="h-4 w-4" />
      <AlertTitle>Account tijdelijk geblokkeerd</AlertTitle>
      <AlertDescription>
        Je account is tijdelijk geblokkeerd en je kunt geen moties indienen of reageren op moties.
        {userProfile?.blocked_reason && (
          <div className="mt-2 text-sm">
            <strong>Reden:</strong> {userProfile.blocked_reason}
          </div>
        )}
        Voor vragen kun je contact opnemen met de moderators.
      </AlertDescription>
    </Alert>
  )
}
