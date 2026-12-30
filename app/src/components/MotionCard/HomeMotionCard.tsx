
import React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, Clock, MapPin, User } from 'lucide-react'
import { Motion } from '@/lib/supabase'
import VoteProgressBar from './VoteProgressBar'
import SignatureProgressBar from './SignatureProgressBar'
import CategoryColorBar from './CategoryColorBar'
import MotionStats from './MotionStats'
import { useVoteStats } from '@/hooks/useVoteStats'
import { useMotionStats } from '@/hooks/useMotionStats'
import { motionTypeLabel } from '@/constants/motionFilters'
import { policyFieldColor, readableTextColor } from '@/constants/policyFields'
import { motieDatum } from '@/lib/utils'
import { useNavigate } from 'react-router-dom'

interface HomeMotionCardProps {
  motion: Motion
  onMotionClick?: (motion: Motion) => void
}

export const HomeMotionCard: React.FC<HomeMotionCardProps> = ({ motion, onMotionClick }) => {
  const { data: voteStats } = useVoteStats(motion.id, motion.type)
  const { data: motionStats } = useMotionStats(motion.id, motion.type)
  const navigate = useNavigate()

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    console.log('🖱️ HomeMotionCard clicked:', motion.id, motion.title)
    
    try {
      // Use slug if available, otherwise use ID
      const identifier = motion.slug || motion.id
      console.log('🔗 Navigating to:', `/motie/${identifier}`)
      
      if (onMotionClick) {
        onMotionClick(motion)
      } else {
        // Direct navigation
        navigate(`/motie/${identifier}`)
      }
    } catch (error) {
      console.error('❌ Navigation error:', error)
      // Fallback to ID-based navigation
      navigate(`/motie/${motion.id}`)
    }
  }

  return (
    <Card 
      className="cursor-pointer transition-all duration-200 h-full overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(10,20,25,0.08)]"
      onClick={handleClick}
    >
      <CategoryColorBar category={motion.category} />
      
      <div className="p-4 flex flex-col h-full">
        <div className="flex-1 space-y-3">
          <div>
            <h3 className="font-display text-[19px] font-semibold leading-tight tracking-[-0.012em] text-ink">
              {motion.title}
            </h3>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Badge 
              className="text-xs border-0" 
              style={{
                backgroundColor: policyFieldColor(motion.category),
                color: readableTextColor(policyFieldColor(motion.category))
              }}
            >
              {motion.category}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {motionTypeLabel(motion.type)}
            </Badge>
          </div>

          <p className="text-sm text-ink2 line-clamp-2 whitespace-pre-wrap">
            {motion.short_description}
          </p>

          <div className="flex items-center gap-3 text-xs text-ink3">
            <div className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              <span>{motion.gemeente}</span>
            </div>
            <div className="flex items-center gap-1">
              <User className="w-3 h-3" />
              <span>{motion.author}</span>
            </div>
            {motieDatum(motion) && (
              <div className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>{motieDatum(motion)}</span>
              </div>
            )}
            {motion.days_remaining !== undefined && (
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{motion.days_remaining === 0 ? 'verlopen' : `${motion.days_remaining} dagen`}</span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {motion.type === 'burgerinitiatief' ? (
            <SignatureProgressBar 
              signatures_count={voteStats?.signatures_count || 0}
              required_signatures={voteStats?.required_signatures || 100}
            />
          ) : (
            <VoteProgressBar 
              votes_voor={voteStats?.votes_voor || 0}
              votes_tegen={voteStats?.votes_tegen || 0} 
              total_votes={voteStats?.total_votes || 0}
            />
          )}
          
          <MotionStats 
            voteCount={motionStats?.voteCount || 0}
            commentCount={motionStats?.commentCount || 0}
            motionType={motion.type}
            signatureCount={motionStats?.signatureCount}
          />
        </div>
      </div>
    </Card>
  )
}
