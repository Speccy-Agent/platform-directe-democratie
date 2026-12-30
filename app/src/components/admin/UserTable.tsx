import React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Eye, User, Ban, UserCheck } from 'lucide-react'
import { AdminUser } from '@/types/adminUser'
import { getRoleBadgeVariant, getRoleDisplayName, getAccountStatusBadgeProps, getVerificationStatusBadgeProps } from '@/utils/adminUserUtils'

interface UserTableProps {
  users: AdminUser[]
  onUserSelect: (user: AdminUser) => void
  onBlockUser: (userId: string, reason: string) => void
  onUnblockUser: (userId: string) => void
}

export const UserTable: React.FC<UserTableProps> = ({
  users,
  onUserSelect,
  onBlockUser,
  onUnblockUser
}) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Gebruiker</TableHead>
          <TableHead>Rol</TableHead>
          <TableHead>Gemeente</TableHead>
          <TableHead>Verificatie</TableHead>
          <TableHead>Account Status</TableHead>
          <TableHead>Aangemaakt</TableHead>
          <TableHead>Acties</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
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
            <TableCell>
              <Badge variant={getRoleBadgeVariant(user.user_role)}>
                {getRoleDisplayName(user.user_role)}
              </Badge>
            </TableCell>
            <TableCell>{user.gemeente || '-'}</TableCell>
            <TableCell>
              {(() => {
                const verificationProps = getVerificationStatusBadgeProps(user.verification_status)
                return <Badge variant={verificationProps.variant} className={verificationProps.className}>{verificationProps.text}</Badge>
              })()}
            </TableCell>
            <TableCell>
              {(() => {
                const statusProps = getAccountStatusBadgeProps(user.account_status, user.blocked_reason)
                return <Badge variant={statusProps.variant} className={statusProps.className}>{statusProps.text}</Badge>
              })()}
            </TableCell>
            <TableCell>
              {new Date(user.created_at).toLocaleDateString('nl-NL')}
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onUserSelect(user)}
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
                        <AlertDialogAction onClick={() => onBlockUser(user.id, 'Geblokkeerd door admin')}>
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
                    onClick={() => onUnblockUser(user.id)}
                  >
                    <UserCheck className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
        {users.length === 0 && (
          <TableRow>
            <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
              Geen gebruikers gevonden
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
}