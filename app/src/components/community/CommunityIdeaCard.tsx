import React from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, MessageSquare, User } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import CommunityStatusBadge from '@/components/community/CommunityStatusBadge'
import CommunityVoteBar from '@/components/community/CommunityVoteBar'
import { deadlineInfo } from '@/lib/communityFormat'
import { CommunityIdea } from '@/types/community'
import { brand } from '@/config/branding'

interface CommunityIdeaCardProps {
  idea: CommunityIdea
}

/** Kaartje van één community-idee in het overzicht. */
export const CommunityIdeaCard = ({ idea }: CommunityIdeaCardProps) => {
  const deadline = deadlineInfo(idea.deadline)

  return (
    <Card className="bg-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(10,20,25,0.08)]">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <Link
            to={`/community/idee/${idea.id}`}
            className="font-display text-[19px] font-semibold tracking-[-0.012em] text-ink transition-colors hover:text-petrol"
          >
            {idea.titel}
          </Link>
          <CommunityStatusBadge status={idea.status} className="shrink-0" />
        </div>

        {idea.body && (
          <p className="text-sm text-ink2 line-clamp-3">
            {idea.body}
          </p>
        )}

        <CommunityVoteBar votes={idea.votes} quorum={idea.quorum} />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink3">
          <span className="inline-flex items-center gap-1">
            <User className="h-3.5 w-3.5" />
            {idea.maker || brand.name}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" />
            {deadline.label}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" />
            {idea.comment_count} {idea.comment_count === 1 ? 'reactie' : 'reacties'}
          </span>
        </div>

        <Link
          to={`/community/idee/${idea.id}`}
          className="inline-block text-sm font-semibold text-petrol transition-colors hover:text-petrol2"
        >
          Bekijk idee en stemming →
        </Link>
      </CardContent>
    </Card>
  )
}

export default CommunityIdeaCard
