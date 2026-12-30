import React from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { STATUS_LABELS, statusBadgeClass } from '@/lib/communityFormat'
import { CommunityIdeaStatus } from '@/types/community'

interface CommunityStatusBadgeProps {
  status: CommunityIdeaStatus
  className?: string
}

/** Statusbadge van een community-idee (Open, Doorgangen, ...). */
export const CommunityStatusBadge = ({ status, className }: CommunityStatusBadgeProps) => (
  <Badge variant="outline" className={cn('font-medium', statusBadgeClass(status), className)}>
    {STATUS_LABELS[status] ?? status}
  </Badge>
)

export default CommunityStatusBadge
