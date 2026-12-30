import React from 'react'
import { cn } from '@/lib/utils'
import {
  CommunityVoteCounts,
} from '@/types/community'
import { castVotes, totalVotes } from '@/lib/communityFormat'

interface CommunityVoteBarProps {
  votes: CommunityVoteCounts
  /** Toont ook het quorum-aantal ("7 van 10 stemmen nodig"). */
  quorum?: number
  className?: string
}

/**
 * Kleine balk met de verdeling van de stemmen (voor / tegen / onthouden).
 * Onder de balk staat hoeveel stemmen er nodig zijn voor het quorum.
 */
export const CommunityVoteBar = ({ votes, quorum, className }: CommunityVoteBarProps) => {
  const totaalStemmen = totalVotes(votes)
  // Voor het quorum tellen alleen "voor" en "tegen" mee (zo rekent de API).
  const uitgebracht = castVotes(votes)
  const voorPct = totaalStemmen > 0 ? (votes.voor / totaalStemmen) * 100 : 0
  const tegenPct = totaalStemmen > 0 ? (votes.tegen / totaalStemmen) * 100 : 0
  const onthoudenPct = totaalStemmen > 0 ? (votes.onthouden / totaalStemmen) * 100 : 0

  const quorumGehaald = typeof quorum === 'number' && quorum > 0 && uitgebracht >= quorum

  return (
    <div className={cn('space-y-1.5', className)}>
      <div
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface2"
        role="img"
        aria-label={`${votes.voor} stemmen voor, ${votes.tegen} tegen, ${votes.onthouden} onthouden`}
      >
        <div
          className="bg-petrol transition-all duration-300"
          style={{ width: `${voorPct}%`, minWidth: votes.voor > 0 ? '3px' : '0px' }}
        />
        <div
          className="bg-ink3/45 transition-all duration-300"
          style={{ width: `${tegenPct}%`, minWidth: votes.tegen > 0 ? '3px' : '0px' }}
        />
        <div
          className="bg-ink3/25 transition-all duration-300"
          style={{ width: `${onthoudenPct}%`, minWidth: votes.onthouden > 0 ? '3px' : '0px' }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink2">
        <span className="flex items-center gap-2">
          <span className="font-medium text-petrol">{votes.voor} voor</span>
          <span className="font-medium text-ink2">{votes.tegen} tegen</span>
          {votes.onthouden > 0 && (
            <span className="font-medium text-ink3">{votes.onthouden} onthouden</span>
          )}
        </span>

        {typeof quorum === 'number' && quorum > 0 && (
          <span
            className={cn(
              'font-medium',
              quorumGehaald ? 'text-groen' : 'text-ink3',
            )}
          >
            {uitgebracht} van {quorum} stemmen nodig
          </span>
        )}
      </div>
    </div>
  )
}

export default CommunityVoteBar
