import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useMotionComments, useAddComment } from '@/hooks/useMotionComments';
import { useCommentUpvotes, useToggleUpvote } from '@/hooks/useCommentUpvotes';
import { useCommentDownvotes, useToggleDownvote } from '@/hooks/useCommentDownvotes';
import { supabase } from '@/integrations/comotie-api/client';
import { toast } from 'sonner';
import { showErrorToast } from '@/lib/apiError';
import { MessageCircle, ThumbsUp, ThumbsDown, Reply, User } from 'lucide-react';
import { UserBadge } from '@/components/UserBadge';
import { Link } from 'react-router-dom';

interface EnhancedCommentsSectionProps {
  motionId: string;
}

interface CommentItemProps {
  comment: any;
  motionId: string;
  isReply?: boolean;
  onReply?: (commentId: string) => void;
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, motionId, isReply = false, onReply }) => {
  const { user, canCommentOrSubmitMotion, canParticipate } = useAuth();
  const { data: upvoteData } = useCommentUpvotes(comment.id, user?.id);
  const { data: downvoteData } = useCommentDownvotes(comment.id, user?.id);
  const toggleUpvote = useToggleUpvote();
  const toggleDownvote = useToggleDownvote();

  const handleUpvote = async () => {
    if (!user || !canCommentOrSubmitMotion()) {
      toast.error('Je moet ingelogd zijn en je profiel compleet hebben om te stemmen');
      return;
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om een reactie te liken. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.');
      return;
    }

    try {
      await toggleUpvote.mutateAsync({
        commentId: comment.id,
        userId: user.id,
        hasUpvoted: upvoteData?.hasUpvoted || false
      });
    } catch (error) {
      toast.error('Fout bij het stemmen');
    }
  };

  const handleDownvote = async () => {
    if (!user || !canCommentOrSubmitMotion()) {
      toast.error('Je moet ingelogd zijn en je profiel compleet hebben om te stemmen');
      return;
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om een reactie te liken. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.');
      return;
    }

    try {
      await toggleDownvote.mutateAsync({
        commentId: comment.id,
        userId: user.id,
        hasDownvoted: downvoteData?.hasDownvoted || false
      });
    } catch (error) {
      toast.error('Fout bij het stemmen');
    }
  };

  const score = (upvoteData?.count || 0) - (downvoteData?.count || 0);

  return (
    <div className={`${isReply ? 'ml-8 border-l-2 border-gray-200 pl-4' : ''} space-y-2`}>
      <div className="bg-gray-50 dark:bg-surface p-4 rounded-lg">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-surface20 rounded-full flex items-center justify-center">
              <User className="w-4 h-4 text-white" />
            </div>
            <div className="flex items-center space-x-2">
              {comment.profile ? (
                <Link 
                  to={`/profiel/${comment.profile.id}`} 
                  className="font-medium text-petrol hover:text-petrol2"
                >
                  {comment.profile.display_name || comment.profile.full_name || comment.profile.username || 'Anoniem'}
                </Link>
              ) : (
                <span className="font-medium italic text-gray-500">
                  {comment.user_id ? 'Anoniem' : 'Account verwijderd'}
                </span>
              )}
              {comment.profile && (
                <UserBadge role={comment.profile.user_role} size="sm" />
              )}
            </div>
          </div>
          <span className="text-xs text-gray-500">
            {new Date(comment.created_at).toLocaleDateString('nl-NL')}
          </span>
        </div>
        
        <p className="text-ink mb-3">{comment.comment_text}</p>
        
        <div className="flex items-center space-x-4 text-sm">
          <button
            onClick={handleUpvote}
            disabled={!user || !canCommentOrSubmitMotion() || !canParticipate()}
            className={`flex items-center space-x-1 px-2 py-1 rounded transition-colors ${
              upvoteData?.hasUpvoted
                ? 'bg-green-100 text-green-700'
                : 'hover:bg-gray-100 text-gray-600'
            }`}
          >
            <ThumbsUp className="w-3 h-3" />
            <span>{upvoteData?.count || 0}</span>
          </button>
          
          <button
            onClick={handleDownvote}
            disabled={!user || !canCommentOrSubmitMotion() || !canParticipate()}
            className={`flex items-center space-x-1 px-2 py-1 rounded transition-colors ${
              downvoteData?.hasDownvoted
                ? 'bg-red-100 text-red-700'
                : 'hover:bg-gray-100 text-gray-600'
            }`}
          >
            <ThumbsDown className="w-3 h-3" />
            <span>{downvoteData?.count || 0}</span>
          </button>
          
          <span className={`px-2 py-1 rounded text-xs font-medium ${
            score > 0 ? 'bg-green-100 text-green-800' : 
            score < 0 ? 'bg-red-100 text-red-800' : 
            'bg-gray-100 text-gray-800'
          }`}>
            Score: {score}
          </span>
          
          {!isReply && onReply && user && canCommentOrSubmitMotion() && canParticipate() && (
            <button
              onClick={() => onReply(comment.id)}
              className="flex items-center space-x-1 px-2 py-1 rounded hover:bg-gray-100 text-gray-600"
            >
              <Reply className="w-3 h-3" />
              <span>Reageren</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const EnhancedCommentsSection: React.FC<EnhancedCommentsSectionProps> = ({ motionId }) => {
  const { user, canCommentOrSubmitMotion } = useAuth();
  const { data: comments, isLoading } = useMotionComments(motionId);
  const addComment = useAddComment();
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canCommentOrSubmitMotion()) {
      toast.error('Je moet ingelogd zijn en akkoord gaan met de voorwaarden om te reageren');
      return;
    }

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.');
      return;
    }

    if (!newComment.trim()) return;

    try {
      await addComment.mutateAsync({
        motionId,
        commentText: newComment.trim()
      });
      setNewComment('');
      toast.success('Reactie toegevoegd');
    } catch (error: unknown) {
      showErrorToast(error, 'Fout bij het toevoegen van reactie');
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canCommentOrSubmitMotion() || !replyingTo) return;

    if (!canParticipate()) {
      toast.error('Bevestig eerst je e-mailadres om te reageren. Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.');
      return;
    }

    if (!replyText.trim()) return;

    try {
      // Add reply with parent_comment_id (user_id leidt de server zelf af)
      const { error } = await supabase
        .from('motion_comments')
        .insert([{
          motion_id: motionId,
          comment_text: replyText.trim(),
          parent_comment_id: replyingTo
        }]);

      if (error) throw error;

      setReplyText('');
      setReplyingTo(null);
      toast.success('Reactie toegevoegd');
      // Trigger refetch
      window.location.reload();
    } catch (error: unknown) {
      showErrorToast(error, 'Fout bij het toevoegen van reactie');
    }
  };

  // Sort comments
  const sortedComments = comments ? [...comments].sort((a, b) => {
    if (sortBy === 'popular') {
      const scoreA = (a.upvotes || 0) - (a.downvotes || 0);
      const scoreB = (b.upvotes || 0) - (b.downvotes || 0);
      return scoreB - scoreA;
    } else {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  }) : [];

  // Separate top-level comments and replies
  const topLevelComments = sortedComments.filter(c => !c.parent_comment_id);
  const replies = sortedComments.filter(c => c.parent_comment_id);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-1/4"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-200 rounded"></div>
              <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <MessageCircle className="w-5 h-5" />
            <span>Reacties ({topLevelComments.length})</span>
          </CardTitle>
          <div className="flex space-x-2">
            <Button
              variant={sortBy === 'newest' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSortBy('newest')}
            >
              Nieuwste
            </Button>
            <Button
              variant={sortBy === 'popular' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSortBy('popular')}
            >
              Populair
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Comment Form */}
        {user ? (
          canCommentOrSubmitMotion() ? (
            <form onSubmit={handleSubmitComment} className="space-y-4">
              <Textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Deel je gedachten over deze motie..."
                rows={3}
              />
              <Button 
                type="submit" 
                disabled={!newComment.trim() || addComment.isPending}
              >
                {addComment.isPending ? 'Plaatsen...' : 'Reactie Plaatsen'}
              </Button>
            </form>
          ) : (
            <div className="text-center p-4 bg-amber-50 dark:bg-amber-950 rounded-lg border dark:border-amber-800">
              <p className="text-sm text-amber-800 dark:text-amber-200 mb-2">
                Ga akkoord met de voorwaarden en stel je gemeente in om te kunnen reageren
              </p>
              <Button asChild size="sm">
                <Link to="/profiel">Profiel Voltooien</Link>
              </Button>
            </div>
          )
        ) : (
          <div className="text-center p-4 bg-surface2 dark:bg-surface2 rounded-[18px] border dark:border-rule">
            <p className="text-sm text-ink dark:text-ink2 mb-2">
              Je moet ingelogd zijn om te reageren
            </p>
            <Button asChild size="sm">
              <Link to="/auth">Inloggen</Link>
            </Button>
          </div>
        )}

        {/* Comments List */}
        <div className="space-y-4">
          {topLevelComments.map((comment) => (
            <div key={comment.id} className="space-y-4">
              <CommentItem 
                comment={comment} 
                motionId={motionId}
                onReply={setReplyingTo}
              />
              
              {/* Reply Form */}
              {replyingTo === comment.id && (
                <div className="ml-8 p-4 bg-gray-50 rounded-lg">
                  <form onSubmit={handleSubmitReply} className="space-y-3">
                    <Textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Reageer op deze comment..."
                      rows={2}
                    />
                    <div className="flex space-x-2">
                      <Button type="submit" size="sm" disabled={!replyText.trim()}>
                        Reageren
                      </Button>
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={() => setReplyingTo(null)}
                      >
                        Annuleren
                      </Button>
                    </div>
                  </form>
                </div>
              )}
              
              {/* Replies */}
              {replies
                .filter(reply => reply.parent_comment_id === comment.id)
                .map(reply => (
                  <CommentItem 
                    key={reply.id}
                    comment={reply} 
                    motionId={motionId}
                    isReply={true}
                  />
                ))}
            </div>
          ))}
          
          {topLevelComments.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>Nog geen reacties. Wees de eerste!</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default EnhancedCommentsSection;
