
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { showErrorToast } from '@/lib/apiError'

export const useCommentUpvotes = (commentId: string, userId?: string) => {
  return useQuery({
    queryKey: ['comment-upvotes', commentId, userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comment_upvotes')
        .select('*')
        .eq('comment_id', commentId)

      if (error) throw error

      const hasUpvoted = userId 
        ? data.some(upvote => upvote.user_id === userId)
        : false

      return {
        count: data.length,
        hasUpvoted
      }
    },
    enabled: !!commentId
  })
}

export const useToggleUpvote = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ commentId, userId, hasUpvoted }: { commentId: string, userId: string, hasUpvoted: boolean }) => {
      if (hasUpvoted) {
        // Remove upvote
        const { error } = await supabase
          .from('comment_upvotes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', userId)
        
        if (error) throw error
      } else {
        // Add upvote
        const { error } = await supabase
          .from('comment_upvotes')
          .insert({ comment_id: commentId, user_id: userId })
        
        if (error) throw error
      }
    },
    onSuccess: (_, { commentId, userId }) => {
      queryClient.invalidateQueries({ queryKey: ['comment-upvotes', commentId, userId] })
      queryClient.invalidateQueries({ queryKey: ['motion-comments'] })
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Fout bij het waarderen van de reactie')
    }
  })
}
