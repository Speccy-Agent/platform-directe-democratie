
import React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, Clock, MessageSquare, Users, MapPin, User } from 'lucide-react'
import { Motion } from '@/lib/supabase'
import VoteProgressBar from './VoteProgressBar'
import SignatureProgressBar from './SignatureProgressBar'
import CategoryColorBar from './CategoryColorBar'
import StatusFlag from './StatusFlag'
import ScrollingDescription from './ScrollingDescription'
import { useVoteStats, VoteStats } from '@/hooks/useVoteStats'
import { useMotionStats } from '@/hooks/useMotionStats'
import { motionTypeLabel } from '@/constants/motionFilters'
import { policyFieldBadge } from '@/constants/policyFields'
import { motieDatum } from '@/lib/utils'

interface CompactMotionCardProps {
  motion: Motion
  onMotionClick: (motion: Motion) => void
  voteStats?: VoteStats
}

const CompactMotionCard: React.FC<CompactMotionCardProps> = ({ motion, onMotionClick, voteStats }) => {
  const { data: fetchedVoteStats } = useVoteStats(motion.id, motion.type)
  const { data: motionStats } = useMotionStats(motion.id, motion.type)
  const stats = voteStats || fetchedVoteStats
  const datum = motieDatum(motion)

  return (
    <Card 
      className="cursor-pointer hover:shadow-lg transition-shadow duration-200 overflow-hidden relative bg-white dark:bg-surface"
      onClick={() => onMotionClick(motion)}
    >
      <CategoryColorBar category={motion.category} />
      <StatusFlag status={motion.status} />
      
      <div className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0 pr-16">
            <div className="flex flex-wrap gap-2 mb-2">
              <Badge className={`${policyFieldBadge(motion.category)} text-xs`}>
                {motion.category}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {motionTypeLabel(motion.type)}
              </Badge>
            </div>
            
            <h3 className="font-semibold text-lg leading-tight mb-2 truncate">
              {motion.title}
            </h3>
            
            <ScrollingDescription 
              description={motion.short_description}
              className="line-clamp-2 mb-3"
            />

            <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
              <div className="flex items-center gap-1">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{motion.gemeente}</span>
              </div>
              <div className="flex items-center gap-1">
                <User className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{motion.author}</span>
              </div>
              {datum && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 flex-shrink-0" />
                  <span>{datum}</span>
                </div>
              )}
              {motion.days_remaining && (
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 flex-shrink-0" />
                  <span>{motion.days_remaining} dagen</span>
                </div>
              )}
            </div>

            {motion.type === 'burgerinitiatief' ? (
              <SignatureProgressBar 
                signatures_count={stats?.signatures_count || 0}
                required_signatures={stats?.required_signatures || 100}
              />
            ) : (
              <VoteProgressBar 
                votes_voor={stats?.votes_voor || 0}
                votes_tegen={stats?.votes_tegen || 0} 
                total_votes={stats?.total_votes || 0}
              />
            )}
          </div>
          
          <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>{motion.type === 'burgerinitiatief' ? (motionStats?.signatureCount || 0) : (motionStats?.voteCount || 0)}</span>
            </div>
            <div className="flex items-center gap-1">
              <MessageSquare className="w-3 h-3" />
              <span>{motionStats?.commentCount || 0}</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

export default CompactMotionCard
