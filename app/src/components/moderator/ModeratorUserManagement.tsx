
import React, { useState, useEffect } from 'react'
import { supabase, API_BASE } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { Eye, User, Ban, UserCheck, KeyRound } from 'lucide-react'
import { UserRole } from '@/contexts/AuthContext'
import { getRoleDefinition } from '@/constants/roles'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UserDetailDialog } from '@/components/admin/UserDetailDialog'

interface User {
  id: string
  email?: string
  created_at: string
  username?: string
  full_name?: string
  display_name?: string
  is_admin: boolean
  user_role: UserRole
  gemeente?: string
  party_name?: string
  verification_status?: string
  verification_document_url?: string
  avatar_url?: string
  phone_number?: string
  bio?: string
  terms_accepted?: boolean
  profile_completed?: boolean
  linkedin_profile_url?: string
  linkedin_verified?: boolean
  account_status?: string
  blocked_at?: string
  blocked_reason?: string
}

const ModeratorUserManagement = () => {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false)
  // Wachtwoord opnieuw instellen: gebruiker, nieuw wachtwoord en de
  // melding van de server.
  const [passwordUser, setPasswordUser] = useState<User | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      // De RPC levert de profielen mét de echte e-mailadressen. Die
      // staan in auth_accounts en komen via een join binnen. Een
      // gewone profielread geeft die adressen niet (en hoeft dat ook
      // niet: alleen een beheerder of moderator heeft hier toegang toe).
      const { data: profiles, error: profilesError } = await supabase
        .rpc('get_user_profiles_with_emails')

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError)
        toast.error('Fout bij het ophalen van gebruikersprofielen')
        setLoading(false)
        return
      }

      const transformedUsers = profiles?.map(profile => ({
        id: profile.id,
        email: profile.email || '',
        created_at: profile.created_at,
        username: profile.username,
        full_name: profile.full_name,
        display_name: profile.display_name,
        is_admin: profile.is_admin || false,
        user_role: profile.user_role || 'burger',
        gemeente: profile.gemeente,
        party_name: profile.party_name,
        verification_status: profile.verification_status,
        verification_document_url: profile.verification_document_url,
        avatar_url: profile.avatar_url,
        phone_number: profile.phone_number,
        bio: profile.bio,
        terms_accepted: profile.terms_accepted,
        profile_completed: profile.profile_completed,
        linkedin_profile_url: profile.linkedin_profile_url,
        linkedin_verified: profile.linkedin_verified,
        account_status: profile.account_status || 'active',
        blocked_at: profile.blocked_at,
        blocked_reason: profile.blocked_reason
      })) || []

      setUsers(transformedUsers)
    } catch (error) {
      console.error('Error fetching users:', error)
      toast.error('Fout bij het ophalen van gebruikers')
    }
    setLoading(false)
  }

  const blockUser = async (userId: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          account_status: 'blocked',
          blocked_at: new Date().toISOString(),
          blocked_reason: reason
        })
        .eq('id', userId)

      if (error) {
        console.error('Error blocking user:', error)
        toast.error('Fout bij het blokkeren van gebruiker')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, account_status: 'blocked', blocked_at: new Date().toISOString(), blocked_reason: reason }
            : user
        )
      )

      toast.success('Gebruiker geblokkeerd')
      fetchUsers()
    } catch (error) {
      console.error('Error blocking user:', error)
      toast.error('Fout bij het blokkeren van gebruiker')
    }
  }

  const unblockUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          account_status: 'active',
          blocked_at: null,
          blocked_reason: null
        })
        .eq('id', userId)

      if (error) {
        console.error('Error unblocking user:', error)
        toast.error('Fout bij het deblokkeren van gebruiker')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, account_status: 'active', blocked_at: undefined, blocked_reason: undefined }
            : user
        )
      )

      toast.success('Gebruiker gedeblokkeerd')
      fetchUsers()
    } catch (error) {
      console.error('Error unblocking user:', error)
      toast.error('Fout bij het deblokkeren van gebruiker')
    }
  }

  const updateUserStatus = async (userId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ verification_status: status })
        .eq('id', userId)

      if (error) {
        console.error('Error updating user status:', error)
        toast.error('Fout bij het bijwerken van gebruikersstatus')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, verification_status: status }
            : user
        )
      )
      
      if (selectedUser && selectedUser.id === userId) {
        setSelectedUser(prevUser => 
          prevUser ? { ...prevUser, verification_status: status } : null
        )
      }
      
      toast.success('Gebruikersstatus bijgewerkt')
    } catch (error) {
      console.error('Error updating user status:', error)
      toast.error('Fout bij het bijwerken van gebruikersstatus')
    }
  }

  const updateUserRole = async (userId: string, role: UserRole) => {
    // Moderators can't change user roles - this is just for viewing
    toast.error('Je hebt geen rechten om gebruikersrollen te wijzigen')
  }

  /**
   * Stelt het wachtwoord van een gebruiker opnieuw in.
   *
   * De gebruiker krijgt ook een resetlink in zijn mailbox. De beheerder
   * zet hier het nieuwe wachtwoord, voor het geval de mail niet komt.
   */
  const setUserPassword = async (user: User) => {
    if (!user.email) {
      toast.error('Dit account heeft geen e-mailadres')
      return
    }
    if (newPassword.length < 8) {
      toast.error('Het wachtwoord moet minimaal 8 tekens lang zijn')
      return
    }
    setPasswordBusy(true)
    try {
      const res = await fetch(`${API_BASE}/auth/admin/set-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          new_password: newPassword
        })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message =
          body?.error?.message || 'Het instellen van het wachtwoord is mislukt.'
        toast.error(message)
        return
      }
      toast.success(`Wachtwoord voor ${user.email} opnieuw ingesteld`)
      setPasswordUser(null)
      setNewPassword('')
    } catch (err) {
      console.error('Error setting password:', err)
      toast.error('Het instellen van het wachtwoord is mislukt')
    } finally {
      setPasswordBusy(false)
    }
  }

  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'admin': return 'destructive'
      case 'moderator': return 'default'
      case 'raadslid': return 'secondary'
      case 'griffier': return 'outline'
      case 'burger': return 'outline'
      default: return 'outline'
    }
  }

  const getRoleDisplayName = (role: UserRole) => {
    return getRoleDefinition(role)?.label ?? 'Onbekend'
  }

  const getAccountStatusBadge = (status?: string, blockedReason?: string) => {
    if (status === 'blocked') {
      return <Badge variant="destructive">Geblokkeerd {blockedReason && `(${blockedReason})`}</Badge>
    }
    return <Badge variant="default" className="bg-green-100 text-green-800">Actief</Badge>
  }

  // Filter out demo users and admins/moderators
  const filteredUsers = users.filter(user => {
    const isNotDemo = !user.username?.toLowerCase().startsWith('demo') && 
                      !user.username?.toLowerCase().startsWith('test') &&
                      !user.display_name?.toLowerCase().includes('demo') &&
                      !user.display_name?.toLowerCase().includes('test')
    
    const isNotAdminOrModerator = user.user_role !== 'admin' && user.user_role !== 'moderator'
    
    return isNotDemo && isNotAdminOrModerator
  })

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-pulse">Gebruikers laden...</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Gebruikers Beheer ({filteredUsers.length} gebruikers)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Gebruiker</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Gemeente</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead>Aangemaakt</TableHead>
                <TableHead>Acties</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={user.avatar_url || ''} />
                        <AvatarFallback>
                          <User className="h-5 w-5" />
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">
                          {user.display_name || user.full_name || user.username || 'Naamloos'}
                        </div>
                        {user.username && user.username !== (user.display_name || user.full_name) && (
                          <div className="text-sm text-muted-foreground">@{user.username}</div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {user.email || 'Geen e-mailadres'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getRoleBadgeVariant(user.user_role)}>
                      {getRoleDisplayName(user.user_role)}
                    </Badge>
                  </TableCell>
                  <TableCell>{user.gemeente || '-'}</TableCell>
                  <TableCell>{getAccountStatusBadge(user.account_status, user.blocked_reason)}</TableCell>
                  <TableCell>
                    {new Date(user.created_at).toLocaleDateString('nl-NL')}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        title="Wachtwoord opnieuw instellen"
                        onClick={() => {
                          setPasswordUser(user)
                          setNewPassword('')
                        }}
                      >
                        <KeyRound className="w-4 h-4" />
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUser(user)
                          setIsDetailDialogOpen(true)
                        }}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      
                      {user.account_status === 'active' && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" size="sm" className="text-orange-600 hover:text-orange-700">
                              <Ban className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Gebruiker blokkeren</AlertDialogTitle>
                              <AlertDialogDescription>
                                Weet je zeker dat je deze gebruiker wilt blokkeren? Ze kunnen dan geen moties meer indienen of reageren.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuleren</AlertDialogCancel>
                              <AlertDialogAction onClick={() => blockUser(user.id, 'Geblokkeerd door moderator')}>
                                Blokkeren
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                      
                      {user.account_status === 'blocked' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-green-600 hover:text-green-700"
                          onClick={() => unblockUser(user.id)}
                        >
                          <UserCheck className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreference">
                    Geen gebruikers gevonden
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <UserDetailDialog
        user={selectedUser}
        isOpen={isDetailDialogOpen}
        onClose={() => {
          setIsDetailDialogOpen(false)
          setSelectedUser(null)
        }}
        onStatusChange={updateUserStatus}
        onRoleChange={updateUserRole}
      />

      {/* Wachtwoord opnieuw instellen. De dialoog staat open zodra er
          een gebruiker gekozen is; de server doet de rest. */}
      <Dialog
        open={!!passwordUser}
        onOpenChange={(open) => {
          if (!open) {
            setPasswordUser(null)
            setNewPassword('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" />
              Wachtwoord opnieuw instellen
            </DialogTitle>
            <DialogDescription>
              {passwordUser
                ? `Stel een nieuw wachtwoord in voor ${passwordUser.email || passwordUser.display_name || 'deze gebruiker'}.`
                : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="moderator-new-password">Nieuw wachtwoord</Label>
            <Input
              id="moderator-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="minimaal 8 tekens"
              autoComplete="new-password"
            />
            <p className="text-sm text-muted-foreground">
              Het wachtwoord gaat niet in een mail naar de gebruiker. Die
              krijgt een melding dat zijn wachtwoord is gewijzigd.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPasswordUser(null)
                setNewPassword('')
              }}
              disabled={passwordBusy}
            >
              Annuleren
            </Button>
            <Button
              onClick={() => passwordUser && setUserPassword(passwordUser)}
              disabled={passwordBusy || newPassword.length < 8}
            >
              {passwordBusy ? 'Bezig...' : 'Wachtwoord instellen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ModeratorUserManagement
