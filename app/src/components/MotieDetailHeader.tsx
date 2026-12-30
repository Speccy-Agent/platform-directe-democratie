import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, MapPin, User, Clock } from 'lucide-react'
import { PolderStatusBadge } from '@/components/polder/Polder'
import { motionTypeLabel } from '@/constants/motionFilters'

interface MotieDetailHeaderProps {
  motion: any
  timeRemaining?: string
}

/** De status krijgt de toon die bij de fase hoort, zoals in het ontwerp. */
const statusToon = (status: string) => {
  switch (status) {
    case 'open':
    case 'actief':
      return 'stemming' as const
    case 'gesloten':
      return 'neutral' as const
    case 'concept':
      return 'behandeling' as const
    case 'ingediend':
      return 'behandeling' as const
    default:
      return 'neutral' as const
  }
}

export const MotieDetailHeader: React.FC<MotieDetailHeaderProps> = ({ motion, timeRemaining }) => {
  const getTypeLabel = (type: string) => motionTypeLabel(type)

  return (
    <Card className="mb-6">
      <CardContent className="p-6">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex-1">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-sm">
                {getTypeLabel(motion.type)}
              </Badge>
              <Badge variant="secondary" className="text-sm">
                {motion.category}
              </Badge>
              <PolderStatusBadge tone={statusToon(motion.status)} className="text-sm">
                {motion.status === 'open' ? 'Actief' : motion.status}
              </PolderStatusBadge>
            </div>

            <h1 className="mb-2 font-display text-[40px] font-bold leading-[1.1] tracking-[-0.025em] text-ink">
              {motion.title}
            </h1>

            <p className="mb-4 text-[19px] leading-relaxed text-ink2">
              {motion.short_description}
            </p>
          </div>

          {timeRemaining && (
            <div className="text-right">
              <div className="mb-1 flex items-center text-sm text-ink3">
                <Clock className="mr-1 h-4 w-4" />
                Tijd over
              </div>
              <div className="font-display text-2xl font-bold text-petrol">
                {timeRemaining}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 text-sm text-ink2 md:grid-cols-3">
          <div className="flex items-center">
            <MapPin className="mr-2 h-4 w-4" />
            <span>{motion.gemeente}</span>
          </div>

          <div className="flex items-center">
            <User className="mr-2 h-4 w-4" />
            <span>{motion.author}</span>
          </div>

          {motion.deadline_date && (
            <div className="flex items-center">
              <Calendar className="mr-2 h-4 w-4" />
              <span>
                Deadline: {new Date(motion.deadline_date).toLocaleDateString('nl-NL')}
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default MotieDetailHeader
