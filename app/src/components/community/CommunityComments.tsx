import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, ChevronDown, ChevronUp, MessageSquare, Reply } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/contexts/AuthContext'
import {
  useCreateCommunityComment,
  useVoteCommunityComment,
} from '@/hooks/useCommunityIdea'
import { formatDate } from '@/lib/communityFormat'
import { cn } from '@/lib/utils'
import { CommunityComment, CommunityCommentDirection } from '@/types/community'
import { toast } from 'sonner'
import { brand } from '@/config/branding'

interface CommunityCommentsProps {
  ideaId: string
  comments: CommunityComment[]
}

/**
 * Reacties op een community-idee, met threads (parent_comment_id) en
 * up/down-stemmen op elke reactie.
 */
export const CommunityComments = ({ ideaId, comments }: CommunityCommentsProps) => {
  const { user, canParticipateCommunity } = useAuth()
  const createComment = useCreateCommunityComment(ideaId)
  const voteComment = useVoteCommunityComment(ideaId)

  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [replyBody, setReplyBody] = useState('')

  // De API levert de eigen comment-stem niet terug; we houden die daarom
  // lokaal bij, zodat de markering na het stemmen zichtbaar blijft.
  const [mijnVotes, setMijnVotes] = useState<Record<string, CommunityCommentDirection | null>>({})

  useEffect(() => {
    const uitServer: Record<string, CommunityCommentDirection> = {}
    const loop = (lijst: CommunityComment[]) => {
      lijst.forEach((comment) => {
        if (comment.mijn_vote) uitServer[comment.id] = comment.mijn_vote
        loop(comment.replies)
      })
    }
    loop(comments)
    if (Object.keys(uitServer).length) {
      setMijnVotes((vorige) => ({ ...vorige, ...uitServer }))
    }
  }, [comments])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!canParticipateCommunity()) {
      toast.error(
        'Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.',
      )
      return
    }
    if (!body.trim()) return

    try {
      await createComment.mutateAsync({ body: body.trim() })
      setBody('')
    } catch {
      // De foutmelding wordt door de hook als toast getoond.
    }
  }

  const handleReply = async (parentId: string) => {
    if (!canParticipateCommunity()) {
      toast.error(
        'Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.',
      )
      return
    }
    if (!replyBody.trim()) return
    try {
      await createComment.mutateAsync({ body: replyBody.trim(), parentCommentId: parentId })
      setReplyBody('')
      setReplyTo(null)
    } catch {
      /* foutmelding via toast */
    }
  }

  const handleVote = (commentId: string, richting: CommunityCommentDirection) => {
    if (!user) return
    if (!canParticipateCommunity()) {
      toast.error(
        'Bevestig eerst je e-mailadres om te liken. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.',
      )
      return
    }
    setMijnVotes((vorige) => ({
      ...vorige,
      // Tweede keer dezelfde richting trekt de stem in (zo werkt de API ook).
      [commentId]: vorige[commentId] === richting ? null : richting,
    }))
    voteComment.mutate({ commentId, richting })
  }

  const renderComment = (comment: CommunityComment, isReply = false) => {
    const mijnVote = comment.id in mijnVotes ? mijnVotes[comment.id] : comment.mijn_vote

    return (
    <div
      key={comment.id}
      className={cn('space-y-2', isReply && 'ml-6 border-l border-border pl-3 mt-3')}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
            comment.is_agent
              ? 'bg-petrol-fill text-white'
              : 'bg-gray-200 text-gray-700 dark:bg-surface2 dark:text-ink2',
          )}
        >
          {comment.is_agent ? <Bot className="h-4 w-4" /> : (comment.maker || 'C').charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-ink">
              {comment.maker || brand.name}
            </span>
            {comment.is_agent && (
              <Badge
                variant="outline"
                className="border-rule bg-surface2 text-petrol dark:border-rule dark:bg-surface2 dark:text-ink2"
              >
                {brand.name}
              </Badge>
            )}
            <span className="text-xs text-ink3">
              {formatDate(comment.created_at)}
            </span>
          </div>

          <p className="whitespace-pre-wrap text-sm text-ink2">
            {comment.body}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant={mijnVote === 'up' ? 'default' : 'ghost'}
                className={cn(
                  'h-7 gap-1 px-2 text-xs',
                  mijnVote === 'up' && 'bg-emerald-600 hover:bg-emerald-700',
                )}
                onClick={() => handleVote(comment.id, 'up')}
                disabled={voteComment.isPending || !canParticipateCommunity()}
                aria-label="Stem omhoog"
              >
                <ChevronUp className="h-3.5 w-3.5" />
                {comment.upvotes}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mijnVote === 'down' ? 'default' : 'ghost'}
                className={cn(
                  'h-7 gap-1 px-2 text-xs',
                  mijnVote === 'down' && 'bg-rose-600 hover:bg-rose-700',
                )}
                onClick={() => handleVote(comment.id, 'down')}
                disabled={voteComment.isPending || !canParticipateCommunity()}
                aria-label="Stem omlaag"
              >
                <ChevronDown className="h-3.5 w-3.5" />
                {comment.downvotes}
              </Button>
            </div>

            {!isReply && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
                onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                disabled={!canParticipateCommunity()}
              >
                <Reply className="h-3.5 w-3.5" />
                Reageren
              </Button>
            )}
          </div>

          {replyTo === comment.id && (
            <div className="space-y-2 pt-2">
              <Textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Schrijf een reactie…"
                className="min-h-[60px] text-sm"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleReply(comment.id)}
                  disabled={createComment.isPending || !replyBody.trim() || !canParticipateCommunity()}
                >
                  Reactie plaatsen
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setReplyTo(null)}>
                  Annuleren
                </Button>
              </div>
            </div>
          )}

          {comment.replies.length > 0 && (
            <div className="space-y-3">
              {comment.replies.map((reply) => renderComment(reply, true))}
            </div>
          )}
        </div>
      </div>
    </div>
    )
  }

  return (
    <div className="space-y-4">
      {user ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Wat denk je? Schrijf een reactie…"
            className="min-h-[90px]"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={createComment.isPending || !body.trim() || !canParticipateCommunity()}
            >
              Reactie plaatsen
            </Button>
          </div>
          {!canParticipateCommunity() && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Bevestig je e-mailadres om te kunnen reageren of liken.{' '}
              <Link to="/profiel" className="font-medium underline">
                Bevestig je e-mailadres
              </Link>
            </p>
          )}
        </form>
      ) : (
        <p className="text-sm text-ink2">
          <Link to="/auth" className="font-medium text-petrol hover:text-petrol2 dark:text-petrol">
            Log in
          </Link>{' '}
          om te reageren op dit idee.
        </p>
      )}

      <Separator />

      {comments.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-ink3">
          <MessageSquare className="h-4 w-4" />
          Nog geen reacties. Wees de eerste die reageert.
        </p>
      ) : (
        <div className="space-y-5">
          {comments.map((comment) => (
            <div key={comment.id} className="space-y-2">
              {renderComment(comment)}
              <Separator className="mt-4" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default CommunityComments
