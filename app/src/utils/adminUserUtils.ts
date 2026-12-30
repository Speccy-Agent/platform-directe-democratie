import { UserRole } from '@/contexts/AuthContext'
import { getRoleDefinition } from '@/constants/roles'

export const getRoleBadgeVariant = (role: UserRole) => {
  switch (role) {
    case 'admin': return 'destructive'
    case 'moderator': return 'default'
    case 'raadslid': return 'secondary'
    case 'griffier': return 'outline'
    case 'burger': return 'outline'
    default: return 'outline'
  }
}

export const getRoleDisplayName = (role: UserRole) => {
  return getRoleDefinition(role)?.label ?? 'Onbekend'
}

export const getAccountStatusBadgeProps = (status?: string, blockedReason?: string) => {
  if (status === 'blocked') {
    return {
      variant: 'destructive' as const,
      text: `Geblokkeerd ${blockedReason ? `(${blockedReason})` : ''}`
    }
  }
  return {
    variant: 'default' as const,
    className: 'bg-green-100 text-green-800',
    text: 'Actief'
  }
}

export const getVerificationStatusBadgeProps = (status?: string) => {
  switch (status) {
    case 'verified':
      return {
        variant: 'default' as const,
        className: 'bg-green-100 text-green-800',
        text: 'Geverifieerd'
      }
    case 'pending':
      return {
        variant: 'secondary' as const,
        text: 'In behandeling'
      }
    case 'rejected':
      return {
        variant: 'destructive' as const,
        text: 'Afgewezen'
      }
    default:
      return {
        variant: 'outline' as const,
        text: 'Onbekend'
      }
  }
}