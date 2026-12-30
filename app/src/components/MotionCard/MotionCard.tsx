import React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Calendar, Clock, MapPin, User } from 'lucide-react'
import { Motion } from '@/lib/supabase'
import VoteProgressBar from './VoteProgressBar'
import SignatureProgressBar from './SignatureProgressBar'
import CategoryColorBar from './CategoryColorBar'
import StatusFlag from './StatusFlag'
import ScrollingDescription from './ScrollingDescription'
import MotionStats from './MotionStats'
import OptimizedTitle from './OptimizedTitle'
import { useVoteStats, VoteStats } from '@/hooks/useVoteStats'
import { useMotionStats, MotionStats as MotionStatsData } from '@/hooks/useMotionStats'
import { policyFieldColor, readableTextColor } from '@/constants/policyFields'
import { motionTypeLabel } from '@/constants/motionFilters'
import { motieDatum } from '@/lib/utils'

export interface MotionCardViewProps {
  motion: Motion
  onMotionClick: (motion: Motion) => void
  voteStats?: VoteStats
  motionStats?: MotionStatsData
  /** Label boven de voortgangsbalk, bijvoorbeeld "Raadsstemming". */
  progressLabel?: string
  /** Vervangt de standaardrij met gemeente, auteur en resterende dagen. */
  meta?: React.ReactNode
  /**
   * De tweede badge. Standaard is dat het type motie; bij een archiefmotie
   * is de categorie al het type, en blijft deze badge leeg.
   */
  typeBadge?: string | null
}

/**
 * De motiekaart zelf, zonder eigen data-ophaalacties.
 *
 * De kaart wordt op twee plekken gebruikt: op de platformpagina (met
 * platformmoties) en op de gemeentepagina (met moties uit het archief).
 * Door de opmaak hier vast te leggen, zien die twee lijsten er hetzelfde uit.
 */
export const MotionCardView: React.FC<MotionCardViewProps> = ({
  motion,
  onMotionClick,
  voteStats,
  motionStats,
  progressLabel,
  meta,
  typeBadge,
}) => {
  const kleur = policyFieldColor(motion.category)
  const tweedeBadge = typeBadge !== undefined ? typeBadge : motionTypeLabel(motion.type)
  const datum = motieDatum(motion)

  return (
    <Card
      className="cursor-pointer transition-all duration-200 h-full overflow-hidden relative bg-card hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(10,20,25,0.08)]"
      onClick={() => onMotionClick(motion)}
    >
      <CategoryColorBar category={motion.category} />
      <StatusFlag status={motion.status} />

      <div className="p-6 flex flex-col h-full">
        <div className="flex-1 space-y-4">
          <div className="flex items-start justify-between gap-2 pr-16">
            <OptimizedTitle title={motion.title} motionId={motion.id} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge
              className="text-xs border-0"
              style={{ backgroundColor: kleur, color: readableTextColor(kleur) }}
            >
              {motion.category}
            </Badge>
            {tweedeBadge && (
              <Badge variant="outline" className="text-xs">
                {tweedeBadge}
              </Badge>
            )}
          </div>

          <ScrollingDescription description={motion.short_description} className="line-clamp-3" />

          {meta ?? (
            <div className="flex items-center gap-4 text-xs text-ink3">
              <div className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>{motion.gemeente}</span>
              </div>
              <div className="flex items-center gap-1">
                <User className="w-3 h-3" />
                <span>{motion.author}</span>
              </div>
              {datum && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>{datum}</span>
                </div>
              )}
              {motion.days_remaining !== undefined && (
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>
                    {motion.days_remaining === 0
                      ? 'verlopen'
                      : `${motion.days_remaining} dagen`}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {progressLabel && (
            <p className="text-xs font-medium text-muted-foreground">{progressLabel}</p>
          )}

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

interface MotionCardProps {
  motion: Motion
  onMotionClick: (motion: Motion) => void
  voteStats?: VoteStats
}

/** De platformkaart: haalt zelf de tellingen op en tekent de kaart. */
export const MotionCard: React.FC<MotionCardProps> = ({
  motion,
  onMotionClick,
  voteStats,
}) => {
  const { data: fetchedVoteStats } = useVoteStats(motion.id, motion.type)
  const { data: motionStats } = useMotionStats(motion.id, motion.type)
  const stats = voteStats || fetchedVoteStats

  return (
    <MotionCardView
      motion={motion}
      onMotionClick={onMotionClick}
      voteStats={stats}
      motionStats={motionStats}
    />
  )
}

export default MotionCard
