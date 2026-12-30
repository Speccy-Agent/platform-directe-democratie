
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useInfiniteComments, useCommentCount, useAddComment, useDeleteComment, type SortOption } from '@/hooks/useInfiniteComments'
import { useToggleUpvote } from '@/hooks/useCommentUpvotes'
import { useAuth } from '@/contexts/AuthContext'
import { Skeleton } from '@/components/ui/skeleton'
import { MessageCircle, User, ChevronUp } from 'lucide-react'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'
import { Link } from 'react-router-dom'
import MarkdownEditor from '@/components/MarkdownEditor'
import CommentItem from '@/components/comments/CommentItem'
import { CommentWithProfile } from '@/components/comments/types'

interface MotieDiscussionSectionProps {
  motionId: string
  categoryColor?: string
}

const MotieDiscussionSection = ({ motionId, categoryColor }: MotieDiscussionSectionProps) => {
  const [newComment, setNewComment] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('newest')
  const [showScrollToTop, setShowScrollToTop] = useState(false)
  
  const { 
    data: commentsData, 
    isLoading, 
    fetchNextPage, 
    hasNextPage, 
    isFetchingNextPage 
  } = useInfiniteComments(motionId, sortBy)
  
  const { data: commentCount } = useCommentCount(motionId)
  const addComment = useAddComment()
  const deleteComment = useDeleteComment()
  const toggleUpvote = useToggleUpvote()
  const { user, userProfile, canParticipate } = useAuth()
  
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleSubmitComment = () => {
    if (!user) {
      toast.error('Je moet ingelogd zijn om te reageren')
      return
    }

    if (!userProfile?.profile_completed) {
      toast.error('Voltooi eerst je profiel om te kunnen reageren')
      return
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.')
      return
    }

    if (newComment.trim()) {
      addComment.mutate(
        { motionId, userId: user.id, commentText: newComment },
        {
          onSuccess: () => {
            setNewComment('')
            toast.success('Reactie geplaatst!')
          },
          onError: (error: Error) => {
            // Bij een cross-gemeente poging geeft de server een Nederlandse
            // melding (403); die tonen we in plaats van een generieke fout.
            showErrorToast(error, 'Er ging iets mis bij het plaatsen van je reactie')
          }
        }
      )
    }
  }

  const handleDeleteComment = (commentId: string) => {
    deleteComment.mutate(commentId, {
      onSuccess: () => {
        toast.success('Reactie verwijderd')
      },
      onError: (error: Error) => {
        showErrorToast(error, 'Er ging iets mis bij het verwijderen van de reactie')
      }
    })
  }

  const handleUpvote = (commentId: string, hasUpvoted: boolean) => {
    if (!user) {
      toast.error('Je moet ingelogd zijn om te upvoten')
      return
    }

    if (!userProfile?.profile_completed) {
      toast.error('Voltooi eerst je profiel om te kunnen upvoten')
      return
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om een reactie te liken. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.')
      return
    }

    toggleUpvote.mutate({ commentId, userId: user.id, hasUpvoted })
  }

  // Flatten comments from infinite query
  const allComments = commentsData?.pages.flatMap(page => page.comments) || []

  // Intersection Observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage()
        }
      },
      { rootMargin: '100px' }
    )

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current)
    }

    return () => {
      if (loadMoreRef.current) {
        observer.unobserve(loadMoreRef.current)
      }
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage])

  // Scroll to top functionality
  useEffect(() => {
    const handleScroll = () => {
      if (containerRef.current) {
        const scrollTop = containerRef.current.scrollTop
        setShowScrollToTop(scrollTop > 400)
      }
    }

    const container = containerRef.current
    if (container) {
      container.addEventListener('scroll', handleScroll)
      return () => container.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const scrollToTop = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [])

  const handleSortChange = useCallback((value: SortOption) => {
    setSortBy(value)
  }, [])

  return (
    <div className="relative">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center space-x-2">
              <MessageCircle className="w-5 h-5" />
              <span>Discussie ({(typeof commentCount === 'number' ? commentCount : 0)})</span>
            </CardTitle>
            <Select value={sortBy} onValueChange={handleSortChange}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Nieuwste eerst</SelectItem>
                <SelectItem value="popular">Populair</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent 
          ref={containerRef}
          className="space-y-4 max-h-[800px] overflow-y-auto"
        >
          {!user ? (
            <div className="text-center p-4 bg-surface2 dark:bg-surface2 rounded-[18px] border dark:border-rule">
              <p className="text-sm text-ink dark:text-ink2 mb-2">
                Je moet ingelogd zijn om te reageren
              </p>
              <Button asChild size="sm">
                <Link to="/auth">Inloggen</Link>
              </Button>
            </div>
          ) : !userProfile?.profile_completed ? (
            <div className="text-center p-4 bg-amber-50 dark:bg-amber-950 rounded-lg border dark:border-amber-800">
              <p className="text-sm text-amber-800 dark:text-amber-200 mb-2">
                Voltooi je profiel om te kunnen reageren
              </p>
              <Button asChild size="sm">
                <Link to="/profiel">Profiel Voltooien</Link>
              </Button>
            </div>
          ) : !canParticipate() ? (
            <div className="text-center p-4 bg-amber-50 dark:bg-amber-950 rounded-lg border dark:border-amber-800">
              <p className="text-sm text-amber-800 dark:text-amber-200 mb-2">
                Bevestig je e-mailadres om te kunnen reageren en liken
              </p>
              <Button asChild size="sm">
                <Link to="/profiel">Bevestig je e-mailadres</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2 sticky top-0 bg-background p-3 border rounded-lg shadow-sm z-10">
              <div className="flex items-start space-x-2">
                <Avatar className="h-7 w-7 flex-shrink-0">
                  <AvatarImage src={userProfile?.avatar_url || ''} />
                  <AvatarFallback>
                    <User className="h-3.5 w-3.5" />
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <MarkdownEditor
                    value={newComment}
                    onChange={setNewComment}
                    placeholder="Deel je mening over deze motie..."
                    rows={3}
                    disabled={addComment.isPending}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button 
                  onClick={handleSubmitComment}
                  disabled={!newComment.trim() || addComment.isPending}
                  className="text-white h-8 px-4 text-sm"
                  style={{ backgroundColor: categoryColor || '#3B82F6' }}
                >
                  {addComment.isPending ? 'Bezig...' : 'Reactie plaatsen'}
                </Button>
              </div>
            </div>
          )}
          
          <div className="space-y-3">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))
            ) : allComments && allComments.length > 0 ? (
              <>
                {allComments.map((comment) => (
                  <CommentItem 
                    key={comment.id} 
                    comment={comment} 
                    user={user}
                    userProfile={userProfile}
                    onUpvote={handleUpvote}
                    onDelete={handleDeleteComment}
                    categoryColor={categoryColor}
                    motionId={motionId}
                  />
                ))}
                
                {/* Infinite scroll trigger */}
                <div ref={loadMoreRef} className="h-4">
                  {isFetchingNextPage && (
                    <div className="flex justify-center py-4">
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <div className="animate-spin w-4 h-4 border-2 border-primary border-t-transparent rounded-full" />
                        <span>Meer reacties laden...</span>
                      </div>
                    </div>
                  )}
                </div>
                
                {/* Load more button fallback */}
                {hasNextPage && !isFetchingNextPage && (
                  <div className="flex justify-center py-4">
                    <Button 
                      variant="outline" 
                      onClick={() => fetchNextPage()}
                      className="text-sm"
                    >
                      Meer reacties laden
                    </Button>
                  </div>
                )}
                
                {!hasNextPage && allComments.length > 0 && (
                  <div className="text-center text-xs text-muted-foreground py-4 border-t">
                    Alle reacties geladen
                  </div>
                )}
              </>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <div className="text-sm">Nog geen reacties. Wees de eerste om te reageren!</div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      
      {/* Scroll to top button */}
      {showScrollToTop && (
        <Button
          onClick={scrollToTop}
          size="sm"
          className="fixed bottom-6 right-6 h-10 w-10 rounded-full shadow-lg z-50"
          style={{ backgroundColor: categoryColor || '#3B82F6' }}
        >
          <ChevronUp className="h-4 w-4 text-white" />
        </Button>
      )}
    </div>
  )
}

export default MotieDiscussionSection
