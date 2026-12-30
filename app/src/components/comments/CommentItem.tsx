import React, { useState, memo } from 'react'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useCommentUpvotes } from '@/hooks/useCommentUpvotes'
import { useAddComment } from '@/hooks/useInfiniteComments'
import { useAuth } from '@/contexts/AuthContext'
import { UserProfileHover } from '@/components/UserProfileHover'
import { UserBadge } from '@/components/UserBadge'
import { ThumbsUp, Trash2, User, Reply } from 'lucide-react'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'
import CommentRenderer from '@/components/CommentRenderer'
import ReplyForm from './ReplyForm'
import { CommentItemProps } from './types'

const CommentItem = memo(({ comment, user, userProfile, onUpvote, onDelete, categoryColor, motionId, isReply = false }: CommentItemProps) => {
  const { data: upvotesData } = useCommentUpvotes(comment.id, user?.id)
  const [showReplyForm, setShowReplyForm] = useState(false)
  const addComment = useAddComment()
  const { canParticipate } = useAuth()

  // Zonder bevestigd e-mailadres mag je niet liken of reageren. De
  // server weigert het ook, maar hier staat het meteen.
  const magDeelnemen = !!user && !!userProfile?.profile_completed && canParticipate()
  
  const canDelete = user && (
    comment.user_id === user.id || 
    userProfile?.is_admin || 
    userProfile?.user_role === 'admin'
  )

  const handleReplySubmit = (replyText: string) => {
    if (!user || !userProfile?.profile_completed) return

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.')
      return
    }
    
    addComment.mutate(
      { 
        motionId: motionId, 
        userId: user.id, 
        commentText: replyText, 
        parentCommentId: comment.id 
      },
      {
        onSuccess: () => {
          setShowReplyForm(false)
          toast.success('Reactie geplaatst!')
        },
        onError: (error: Error) => {
          showErrorToast(error, 'Er ging iets mis bij het plaatsen van je reactie')
        }
      }
    )
  }

  const handleReplyCancel = () => {
    setShowReplyForm(false)
  }

  return (
    <div className={`${isReply ? 'ml-6 border-l-2 border-muted pl-3' : 'border rounded-lg p-3'} ${isReply ? 'py-2' : ''}`}>
      <div className="flex items-start space-x-2">
        <UserProfileHover userId={comment.user_id || ''}>
          <Avatar className={`${isReply ? 'h-6 w-6' : 'h-7 w-7'} flex-shrink-0`}>
            <AvatarImage src={comment.profile?.avatar_url || ''} />
            <AvatarFallback>
              <User className={`${isReply ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
            </AvatarFallback>
          </Avatar>
        </UserProfileHover>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center space-x-1.5">
              {comment.user_id ? (
                <UserProfileHover userId={comment.user_id} className={`font-medium ${isReply ? 'text-xs' : 'text-sm'} hover:underline`}>
                  {comment.profile?.display_name ||
                   comment.profile?.full_name ||
                   comment.profile?.username ||
                   `Gebruiker ${comment.user_id.slice(0, 8)}`}
                </UserProfileHover>
              ) : (
                <span className={`font-medium italic text-muted-foreground ${isReply ? 'text-xs' : 'text-sm'}`}>
                  Account verwijderd
                </span>
              )}
              {comment.profile?.user_role && (
                <UserBadge role={comment.profile.user_role as any} size="sm" />
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">
                {new Date(comment.created_at).toLocaleDateString('nl-NL')}
              </span>
              {canDelete && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-red-500 hover:text-red-700">
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reactie verwijderen</AlertDialogTitle>
                      <AlertDialogDescription>
                        Weet je zeker dat je deze reactie wilt verwijderen? Dit kan niet ongedaan worden gemaakt.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuleren</AlertDialogCancel>
                      <AlertDialogAction onClick={() => onDelete(comment.id)} className="bg-red-500 hover:bg-red-600">
                        Verwijderen
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
          
          <div className={`${isReply ? 'mb-2' : 'mb-2.5'}`}>
            <div className={`${isReply ? 'text-xs' : 'text-sm'} text-foreground leading-relaxed`}>
              <CommentRenderer content={comment.comment_text} />
            </div>
          </div>
          
          <div className="flex items-center space-x-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onUpvote(comment.id, upvotesData?.hasUpvoted || false)}
              className={`text-xs h-6 px-2 ${upvotesData?.hasUpvoted ? 'text-petrol' : 'text-muted-foreground'} hover:bg-muted/50`}
              disabled={!magDeelnemen}
            >
              <ThumbsUp className={`w-3 h-3 mr-1 ${upvotesData?.hasUpvoted ? 'fill-current' : ''}`} />
              {upvotesData?.count || 0}
            </Button>
            
            {!isReply && magDeelnemen && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowReplyForm(!showReplyForm)}
                className="text-xs h-6 px-2 text-muted-foreground hover:text-foreground hover:bg-muted/50"
              >
                <Reply className="w-3 h-3 mr-1" />
                Reageren
              </Button>
            )}
          </div>

          {showReplyForm && (
            <div className="mt-2">
              <ReplyForm
                onSubmit={handleReplySubmit}
                onCancel={handleReplyCancel}
                placeholder={`Reageer op ${comment.profile?.display_name || comment.profile?.full_name || 'deze comment'}...`}
                categoryColor={categoryColor}
                isLoading={addComment.isPending}
              />
            </div>
          )}
        </div>
      </div>

      {/* Render replies */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="mt-3 space-y-2">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              user={user}
              userProfile={userProfile}
              onUpvote={onUpvote}
              onDelete={onDelete}
              categoryColor={categoryColor}
              motionId={motionId}
              isReply={true}
            />
          ))}
        </div>
      )}
    </div>
  )
})

export default CommentItem