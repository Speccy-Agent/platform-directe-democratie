
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { MotionCard } from './MotionCard/MotionCard'
import CompactMotionCard from './MotionCard/CompactMotionCard'
import { Motion } from '@/lib/supabase'
import { useBulkVoteStats } from '@/hooks/useVoteStats'

interface MotiesGridProps {
  motions: Motion[]
  loading?: boolean
  viewMode?: 'grid' | 'compact'
  voteStats?: Record<string, {
    votes_voor: number
    votes_tegen: number
    votes_onthouden: number
    total_votes: number
  }>
}

const MotiesGrid: React.FC<MotiesGridProps> = ({ 
  motions, 
  loading = false, 
  viewMode = 'grid',
  voteStats = {}
}) => {
  const navigate = useNavigate()
  
  // Fetch bulk vote stats if not provided
  const motionData = motions.map(m => ({ id: m.id, type: m.type }))
  const { data: fetchedVoteStats } = useBulkVoteStats(motionData)
  const allVoteStats = Object.keys(voteStats).length > 0 ? voteStats : fetchedVoteStats

  const handleMotionClick = (motion: Motion) => {
    if (motion.slug) {
      navigate(`/motie/${motion.slug}`)
    } else {
      navigate(`/motie/${motion.id}`)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="bg-surface rounded-lg shadow-sm border animate-pulse overflow-hidden">
            <div className="h-1 bg-gray-200"></div>
            <div className="p-6">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2 mb-2"></div>
              <div className="h-20 bg-gray-200 rounded mb-4"></div>
              <div className="flex space-x-4">
                <div className="h-3 bg-gray-200 rounded w-16"></div>
                <div className="h-3 bg-gray-200 rounded w-16"></div>
                <div className="h-3 bg-gray-200 rounded w-16"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (motions.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-500 text-lg mb-2">Geen moties gevonden</div>
        <p className="text-ink3">Probeer je filters aan te passen</p>
      </div>
    )
  }

  if (viewMode === 'compact') {
    return (
      <div className="space-y-4">
        {motions.map((motion) => (
          <CompactMotionCard
            key={motion.id}
            motion={motion}
            onMotionClick={handleMotionClick}
            voteStats={allVoteStats?.[motion.id]}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {motions.map((motion) => (
        <MotionCard
          key={motion.id}
          motion={motion}
          onMotionClick={handleMotionClick}
          voteStats={allVoteStats?.[motion.id]}
        />
      ))}
    </div>
  )
}

export default MotiesGrid
