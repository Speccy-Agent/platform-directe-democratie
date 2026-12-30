
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { showErrorToast } from '@/lib/apiError'

export const useCommentDownvotes = (commentId: string, userId?: string) => {
  return useQuery({
    queryKey: ['comment-downvotes', commentId, userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('comment_downvotes')
        .select('*')
        .eq('comment_id', commentId)

      if (error) throw error

      const hasDownvoted = userId 
        ? data.some(downvote => downvote.user_id === userId)
        : false

      return {
        count: data.length,
        hasDownvoted
      }
    },
    enabled: !!commentId
  })
}

export const useToggleDownvote = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ commentId, userId, hasDownvoted }: { commentId: string, userId: string, hasDownvoted: boolean }) => {
      if (hasDownvoted) {
        // Remove downvote
        const { error } = await supabase
          .from('comment_downvotes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', userId)
        
        if (error) throw error
      } else {
        // Add downvote
        const { error } = await supabase
          .from('comment_downvotes')
          .insert({ comment_id: commentId, user_id: userId })
        
        if (error) throw error
      }
    },
    onSuccess: (_, { commentId, userId }) => {
      queryClient.invalidateQueries({ queryKey: ['comment-downvotes', commentId, userId] })
      queryClient.invalidateQueries({ queryKey: ['motionComments'] })
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Fout bij het waarderen van de reactie')
    }
  })
}
