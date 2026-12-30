
import React, { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { User, Mail, Phone, MapPin, Calendar, Shield, FileText, Save, X } from 'lucide-react'
import { UserRole } from '@/contexts/AuthContext'
import { AdminUser } from '@/types/adminUser'
import { ADMIN_ASSIGNABLE_ROLES, getRoleDefinition } from '@/constants/roles'

interface UserDetailDialogProps {
  user: AdminUser | null
  isOpen: boolean
  onClose: () => void
  onStatusChange: (userId: string, status: string) => void
  onRoleChange: (userId: string, role: UserRole) => void
}

export const UserDetailDialog: React.FC<UserDetailDialogProps> = ({
  user,
  isOpen,
  onClose,
  onStatusChange,
  onRoleChange
}) => {
  const [pendingRole, setPendingRole] = useState<UserRole>('burger')
  const [pendingStatus, setPendingStatus] = useState<string>('pending')
  const [hasChanges, setHasChanges] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Sync pending state with user data when user changes or dialog opens
  useEffect(() => {
    if (user && isOpen) {
      setPendingRole(user.user_role || 'burger')
      setPendingStatus(user.verification_status || 'pending')
      setHasChanges(false)
    }
  }, [user, isOpen])

  // Check for changes
  useEffect(() => {
    if (user) {
      const roleChanged = pendingRole !== user.user_role
      const statusChanged = pendingStatus !== (user.verification_status || 'pending')
      setHasChanges(roleChanged || statusChanged)
    }
  }, [pendingRole, pendingStatus, user])

  const handleSave = async () => {
    if (!user || !hasChanges) return

    setIsSaving(true)
    try {
      // Save role if changed
      if (pendingRole !== user.user_role) {
        await onRoleChange(user.id, pendingRole)
      }

      // Save status if changed  
      if (pendingStatus !== (user.verification_status || 'pending')) {
        await onStatusChange(user.id, pendingStatus)
      }

      setHasChanges(false)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    if (user) {
      setPendingRole(user.user_role || 'burger')
      setPendingStatus(user.verification_status || 'pending')
      setHasChanges(false)
    }
  }

  const handleClose = () => {
    if (hasChanges) {
      if (confirm('Je hebt onopgeslagen wijzigingen. Weet je zeker dat je wilt sluiten?')) {
        handleCancel()
        onClose()
      }
    } else {
      onClose()
    }
  }

  if (!user) return null

  const getRoleDisplayName = (role: UserRole) => {
    return getRoleDefinition(role)?.label ?? 'Onbekend'
  }

  const getVerificationStatusDisplay = (status?: string) => {
    switch (status) {
      case 'verified': return { text: 'Geverifieerd', variant: 'default' as const, className: 'bg-green-100 text-green-800' }
      case 'pending': return { text: 'In behandeling', variant: 'secondary' as const, className: '' }
      case 'rejected': return { text: 'Afgewezen', variant: 'destructive' as const, className: '' }
      default: return { text: 'Onbekend', variant: 'outline' as const, className: '' }
    }
  }

  const verificationStatus = getVerificationStatusDisplay(user.verification_status)

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarImage src={user.avatar_url || ''} />
              <AvatarFallback>
                <User className="h-6 w-6" />
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="font-semibold text-lg">
                {user.display_name || user.full_name || user.username || 'Naamloos'}
              </div>
              <div className="text-sm text-muted-foreground">
                {user.email}
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" />
                Basisinformatie
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Gebruikersnaam</label>
                  <p className="text-sm">{user.username || 'Niet ingesteld'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Volledige naam</label>
                  <p className="text-sm">{user.full_name || 'Niet ingesteld'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Weergavenaam</label>
                  <p className="text-sm">{user.display_name || 'Niet ingesteld'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <p className="text-sm flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    {user.email || 'Niet beschikbaar'}
                  </p>
                </div>
              </div>
              
              {user.bio && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Bio</label>
                  <p className="text-sm bg-muted p-2 rounded">{user.bio}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact & Location */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Contact & Locatie
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Gemeente</label>
                  <p className="text-sm">{user.gemeente || 'Niet ingesteld'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Partij</label>
                  <p className="text-sm">{user.party_name || 'Geen partij'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Telefoonnummer</label>
                  <p className="text-sm flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {user.phone_number || 'Niet ingesteld'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Geboortedatum</label>
                  <p className="text-sm flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Niet beschikbaar
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Account Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Account Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Huidige rol</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={user.user_role === 'admin' ? 'destructive' : 'default'}>
                      {getRoleDisplayName(user.user_role)}
                    </Badge>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Verificatiestatus</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={verificationStatus.variant} className={verificationStatus.className}>
                      {verificationStatus.text}
                    </Badge>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Account status</label>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant={user.account_status === 'blocked' ? 'destructive' : 'default'} 
                           className={user.account_status === 'active' ? 'bg-green-100 text-green-800' : ''}>
                      {user.account_status === 'blocked' ? 'Geblokkeerd' : 'Actief'}
                    </Badge>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Aangemaakt</label>
                  <p className="text-sm">{new Date(user.created_at).toLocaleDateString('nl-NL')}</p>
                </div>
              </div>

              {user.account_status === 'blocked' && (
                <div className="bg-destructive/10 p-3 rounded border border-destructive/20">
                  <div className="text-sm font-medium text-destructive">Account geblokkeerd</div>
                  {user.blocked_reason && (
                    <div className="text-sm text-destructive/80 mt-1">Reden: {user.blocked_reason}</div>
                  )}
                  {user.blocked_at && (
                    <div className="text-sm text-destructive/80 mt-1">
                      Geblokkeerd op: {new Date(user.blocked_at).toLocaleString('nl-NL')}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Profiel compleet</label>
                  <p className="text-sm">{user.profile_completed ? 'Ja' : 'Nee'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Voorwaarden geaccepteerd</label>
                  <p className="text-sm">{user.terms_accepted ? 'Ja' : 'Nee'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Admin Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Beheeracties
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Rol wijzigen</label>
                  <Select value={pendingRole} onValueChange={(value) => setPendingRole(value as UserRole)}>
                    <SelectTrigger className="w-full mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADMIN_ASSIGNABLE_ROLES.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {(pendingRole === 'raadslid' || pendingRole === 'griffier') && (
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">Verificatiestatus wijzigen</label>
                    <Select value={pendingStatus} onValueChange={setPendingStatus}>
                      <SelectTrigger className="w-full mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">In behandeling</SelectItem>
                        <SelectItem value="verified">Geverifieerd</SelectItem>
                        <SelectItem value="rejected">Afgewezen</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <DialogFooter className="flex justify-between">
          <Button variant="outline" onClick={handleClose}>
            <X className="w-4 h-4 mr-2" />
            Sluiten
          </Button>
          
          <div className="flex gap-2">
            {hasChanges && (
              <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
                Annuleren
              </Button>
            )}
            <Button 
              onClick={handleSave} 
              disabled={!hasChanges || isSaving}
              className="bg-primary hover:bg-primary/90"
            >
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Opslaan...' : 'Wijzigingen opslaan'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
