
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import VoteProgressBar from './VoteProgressBar'

interface VoteStatsProps {
  voteStats: {
    votes_voor: number
    votes_tegen: number
    votes_onthouden: number
    total_votes: number
  }
}

export const VoteStats: React.FC<VoteStatsProps> = ({ voteStats }) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Stemresultaten</CardTitle>
      </CardHeader>
      <CardContent>
        <VoteProgressBar
          votes_voor={voteStats.votes_voor}
          votes_tegen={voteStats.votes_tegen}
          total_votes={voteStats.total_votes}
        />
      </CardContent>
    </Card>
  )
}
