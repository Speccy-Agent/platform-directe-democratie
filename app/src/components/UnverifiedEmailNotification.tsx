import React from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { MailWarning } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { brand } from '@/config/branding'

/**
 * Melding voor een account zonder bevestigd e-mailadres.
 *
 * Het account is gewoon bruikbaar: je kunt inloggen, meelezen en
 * volgen. Meedoen aan het gesprek niet: reageren, liken, stemmen en
 * het indienen van een burgermotie wachten op de bevestiging. De
 * server dwingt dat ook af, dus dit is de nette vooraankondiging.
 */
export const UnverifiedEmailNotification = () => {
  const { emailBevestigd, resendConfirmationEmail } = useAuth()

  if (emailBevestigd) return null

  return (
    <Alert className="mb-6 border-orange-200 bg-orange-50 dark:bg-orange-900/20">
      <MailWarning className="h-4 w-4 text-orange-600" />
      <AlertTitle>E-mailadres nog niet bevestigd</AlertTitle>
      <AlertDescription>
        <p className="mb-2">
          Je account werkt gewoon: je kunt inloggen, meelezen en volgen. Maar om te{' '}
          <strong>reageren, te liken of te stemmen</strong> en om een{' '}
          <strong>burgermotie</strong> in te dienen moet je e-mailadres eerst bevestigd
          zijn. Kijk in je inbox naar de bevestigingsmail van {brand.name}.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={resendConfirmationEmail}
          className="bg-white hover:bg-gray-50"
        >
          Stuur de bevestigingsmail opnieuw
        </Button>
      </AlertDescription>
    </Alert>
  )
}
