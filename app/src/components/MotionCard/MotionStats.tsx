
import React from 'react'
import { MessageSquare, Users, PenTool } from 'lucide-react'

interface MotionStatsProps {
  voteCount: number
  commentCount: number
  motionType: string
  signatureCount?: number
}

const MotionStats: React.FC<MotionStatsProps> = ({ 
  voteCount, 
  commentCount, 
  motionType, 
  signatureCount 
}) => {
  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <div className="flex items-center gap-1">
        {motionType === 'burgerinitiatief' ? (
          <>
            <PenTool className="w-3 h-3" />
            <span>{signatureCount || 0} handtekeningen</span>
          </>
        ) : (
          <>
            <Users className="w-3 h-3" />
            <span>{voteCount} stemmen</span>
          </>
        )}
      </div>
      <div className="flex items-center gap-1">
        <MessageSquare className="w-3 h-3" />
        <span>{commentCount} reacties</span>
      </div>
    </div>
  )
}

export default MotionStats
