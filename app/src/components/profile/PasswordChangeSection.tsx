import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { auth } from '@/integrations/comotie-auth/client'

/**
 * Wachtwoord wijzigen.
 *
 * De gebruiker voert zijn huidige wachtwoord in en kiest een nieuw
 * wachtwoord. De server controleert het huidige wachtwoord, zet het
 * nieuwe en stuurt een bevestigingsmail. De ingelogde sessie blijft
 * geldig, dus de gebruiker hoeft niet opnieuw in te loggen.
 */
export const PasswordChangeSection: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!currentPassword) {
      toast.error('Vul je huidige wachtwoord in')
      return
    }
    if (newPassword.length < 8) {
      toast.error('Het nieuwe wachtwoord moet minimaal 8 tekens lang zijn')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('De twee wachtwoorden zijn niet gelijk')
      return
    }
    if (newPassword === currentPassword) {
      toast.error('Het nieuwe wachtwoord is hetzelfde als je huidige wachtwoord')
      return
    }

    setIsSaving(true)
    try {
      const { error } = await auth.changePassword(currentPassword, newPassword)
      if (error) throw new Error(error.message)

      toast.success('Je wachtwoord is gewijzigd')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Er ging iets mis'
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="w-5 h-5" />
          Wachtwoord wijzigen
        </CardTitle>
        <CardDescription>
          Kies een nieuw wachtwoord van minimaal 8 tekens. Je blijft ingelogd.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current-password">Huidig wachtwoord</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-password">Nieuw wachtwoord</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="minimaal 8 tekens"
              autoComplete="new-password"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">Herhaal nieuw wachtwoord</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>

          <Button type="submit" disabled={isSaving} className="w-full">
            {isSaving ? 'Bezig...' : 'Wachtwoord wijzigen'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default PasswordChangeSection
