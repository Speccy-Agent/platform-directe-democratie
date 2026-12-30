
import React from 'react'
import { Badge } from '@/components/ui/badge'
import { UserRole } from '@/contexts/AuthContext'
import { getRoleDefinition } from '@/constants/roles'

interface UserBadgeProps {
  role: UserRole
  size?: 'sm' | 'md'
}

export const UserBadge: React.FC<UserBadgeProps> = ({ role, size = 'md' }) => {
  const definition = getRoleDefinition(role)

  const getBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'destructive'
      case 'raadslid':
        return 'default'
      case 'moderator':
        return 'secondary'
      case 'griffier':
        return 'outline'
      case 'burger':
        return 'outline'
      default:
        return 'outline'
    }
  }

  return (
    <Badge
      variant={getBadgeVariant(role)}
      className={`${size === 'sm' ? 'text-xs px-1.5 py-0.5' : ''} ${definition?.badgeClassName ?? 'bg-gray-100 text-gray-800 border-gray-200'}`}
    >
      {definition?.label ?? 'Burger'}
    </Badge>
  )
}
