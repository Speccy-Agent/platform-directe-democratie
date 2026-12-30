import React from 'react'

interface VoteProgressBarProps {
  votes_voor: number
  votes_tegen: number
  total_votes: number
}

/**
 * De stemverhouding als twee balken naast elkaar.
 *
 * In ontwerp "04 - poldergroen" loopt de balk voor in het petrolblauw en de
 * balk tegen in het grijs. Daarmee valt de balk vanzelf weg bij het
 * kleurgebruik van de pagina.
 */
const VoteProgressBar: React.FC<VoteProgressBarProps> = ({
  votes_voor,
  votes_tegen,
  total_votes
}) => {
  const voorPercentage = total_votes > 0 ? (votes_voor / total_votes) * 100 : 0
  const tegenPercentage = total_votes > 0 ? (votes_tegen / total_votes) * 100 : 0

  return (
    <div className="space-y-1.5">
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-surface2">
        <div
          className="block h-full bg-petrol transition-all duration-300"
          style={{ width: `${voorPercentage}%`, minWidth: voorPercentage > 0 ? '2px' : '0px' }}
        />
        <div
          className="block h-full bg-ink3/45 transition-all duration-300"
          style={{ width: `${tegenPercentage}%`, minWidth: tegenPercentage > 0 ? '2px' : '0px' }}
        />
      </div>
      <div className="flex justify-between text-xs text-ink3">
        <span className="text-petrol">Voor: {votes_voor}</span>
        <span>Tegen: {votes_tegen}</span>
      </div>
    </div>
  )
}

export default VoteProgressBar
