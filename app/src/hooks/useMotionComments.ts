
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { showErrorToast } from '@/lib/apiError'

export const useMotionComments = (motionId: string) => {
  return useQuery({
    queryKey: ['motionComments', motionId],
    queryFn: async () => {
      // First get comments
      const { data: comments, error: commentsError } = await supabase
        .from('motion_comments')
        .select('*')
        .eq('motion_id', motionId)
        .order('created_at', { ascending: true }) // Changed to ascending for better threading

      if (commentsError) {
        console.error('Error fetching comments:', commentsError)
        throw commentsError
      }

      if (!comments || comments.length === 0) {
        return []
      }

      // Get unique user IDs
      const userIds = [...new Set(comments.map(comment => comment.user_id).filter(Boolean))]

      // Fetch profiles for all users (excluding admin profiles)
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, display_name, full_name, username, avatar_url, user_role')
        .in('id', userIds)
        .neq('user_role', 'admin')

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError)
        // Continue without profiles if there's an error
      }

      // Combine comments with profile data
      const commentsWithProfiles = comments.map(comment => ({
        ...comment,
        profile: profiles?.find(profile => profile.id === comment.user_id) || null
      }))

      // Organize comments into threaded structure
      const topLevelComments = commentsWithProfiles.filter(comment => !comment.parent_comment_id)
      const replies = commentsWithProfiles.filter(comment => comment.parent_comment_id)

      // Add replies to their parent comments
      const threadedComments = topLevelComments.map(comment => ({
        ...comment,
        replies: replies
          .filter(reply => reply.parent_comment_id === comment.id)
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      }))

      // Sort top level comments by newest first
      return threadedComments.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    },
    enabled: !!motionId
  })
}

export const useAddComment = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ 
      motionId, 
      commentText, 
      parentCommentId 
    }: { 
      motionId: string
      /** Deprecated: de server leidt user_id af uit het token. */
      userId?: string
      commentText: string
      parentCommentId?: string 
    }) => {
      // user_id wordt niet meegestuurd: de server leidt die af uit het token.
      const { data, error } = await supabase
        .from('motion_comments')
        .insert([
          {
            motion_id: motionId,
            comment_text: commentText,
            parent_comment_id: parentCommentId || null
          }
        ])
        .select()

      if (error) {
        console.error('Error adding comment:', error)
        throw error
      }

      return data
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['motionComments', variables.motionId] })
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Er ging iets mis bij het plaatsen van je reactie')
    }
  })
}

export const useDeleteComment = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await supabase
        .from('motion_comments')
        .delete()
        .eq('id', commentId)

      if (error) {
        console.error('Error deleting comment:', error)
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['motionComments'] })
    }
  })
}
