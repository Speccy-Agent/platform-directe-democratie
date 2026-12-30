import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import MunicipalitySelect from '@/components/MunicipalitySelect'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { auth } from '@/integrations/comotie-auth/client'
import { ADMIN_ASSIGNABLE_ROLES, getRoleDefinition, type RoleId } from '@/constants/roles'

/**
 * Beheerder maakt een account aan.
 *
 * De beheerder vult het e-mailadres, de naam, de gemeente en het
 * accounttype in. Er wordt GEEN wachtwoord gevraagd en er wordt ook
 * geen wachtwoord gemaild: de gebruiker kiest zelf een wachtwoord via
 * de link die de server hem mailt. Die link is 24 uur geldig en kan
 * maar één keer gebruikt worden.
 *
 * De rollen komen uit src/constants/roles.ts, zodat de lijst hier niet
 * kan afwijken van de rest van de app. Een raadslid moet een partijnaam
 * opgeven; de server controleert dat ook.
 */
export const AdminCreateUserDialog: React.FC<{ onCreated?: () => void }> = ({
  onCreated,
}) => {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<RoleId>('burger')
  const [gemeente, setGemeente] = useState('')
  const [partyName, setPartyName] = useState('')

  const reset = () => {
    setEmail('')
    setFullName('')
    setUsername('')
    setRole('burger')
    setGemeente('')
    setPartyName('')
  }

  const handleCreate = async () => {
    if (!email.trim()) {
      toast.error('Vul een e-mailadres in')
      return
    }
    if (fullName.trim().length < 2) {
      toast.error('Vul de naam in')
      return
    }
    if (!gemeente) {
      toast.error('Kies een gemeente')
      return
    }
    const rolDef = getRoleDefinition(role)
    if (rolDef?.requiresPartyName && !partyName.trim()) {
      toast.error('Een raadslid moet bij een partij horen')
      return
    }

    setBusy(true)
    try {
      const { error } = await auth.adminCreateUser({
        email: email.trim(),
        full_name: fullName.trim(),
        username: username.trim() || undefined,
        user_role: role,
        gemeente,
        party_name: rolDef?.requiresPartyName ? partyName.trim() : null,
      })
      if (error) throw new Error(error.message)

      toast.success(
        `Account aangemaakt. ${email.trim()} krijgt een mail om zelf een wachtwoord te kiezen.`
      )
      setOpen(false)
      reset()
      onCreated?.()
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Er ging iets mis'
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }

  const rolDef = getRoleDefinition(role)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) reset()
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="w-4 h-4 mr-2" />
          Account aanmaken
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Account aanmaken</DialogTitle>
          <DialogDescription>
            De gebruiker kiest zelf een wachtwoord via de link die we hem
            mailen. Die link is 24 uur geldig.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="admin-create-email">E-mailadres</Label>
            <Input
              id="admin-create-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="naam@voorbeeld.nl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-create-name">Naam</Label>
            <Input
              id="admin-create-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Voor- en achternaam"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="admin-create-username">Gebruikersnaam</Label>
            <Input
              id="admin-create-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Laat leeg om af te leiden uit het e-mailadres"
            />
          </div>

          <div className="space-y-2">
            <Label>Accounttype</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as RoleId)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Kies een accounttype" />
              </SelectTrigger>
              <SelectContent>
                {ADMIN_ASSIGNABLE_ROLES.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {rolDef && (
              <p className="text-sm text-muted-foreground">{rolDef.description}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Gemeente</Label>
            <MunicipalitySelect value={gemeente} onValueChange={setGemeente} />
          </div>

          {rolDef?.requiresPartyName && (
            <div className="space-y-2">
              <Label htmlFor="admin-create-party">Partijnaam</Label>
              <Input
                id="admin-create-party"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Bijvoorbeeld: VVD"
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setOpen(false)
              reset()
            }}
            disabled={busy}
          >
            Annuleren
          </Button>
          <Button onClick={handleCreate} disabled={busy}>
            {busy ? 'Bezig...' : 'Account aanmaken'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default AdminCreateUserDialog
