import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { showErrorToast } from '@/lib/apiError'

const COMMENTS_PER_PAGE = 10

export type SortOption = 'newest' | 'popular'

interface CommentPage {
  comments: any[]
  hasMore: boolean
}

export const useInfiniteComments = (motionId: string, sortBy: SortOption = 'newest') => {
  return useInfiniteQuery<CommentPage>({
    queryKey: ['infiniteComments', motionId, sortBy],
    queryFn: async ({ pageParam = 0 }): Promise<CommentPage> => {
      const page = pageParam as number
      
      // First get top-level comments with pagination
      const baseQuery = supabase
        .from('motion_comments')
        .select('*')
        .eq('motion_id', motionId)
        .is('parent_comment_id', null)
        .range(page * COMMENTS_PER_PAGE, (page + 1) * COMMENTS_PER_PAGE - 1)

      // Apply sorting
      const { data: topLevelComments, error: commentsError } = sortBy === 'newest' 
        ? await baseQuery.order('created_at', { ascending: false })
        : await baseQuery.order('upvotes', { ascending: false }).order('created_at', { ascending: false })

      if (commentsError) {
        console.error('Error fetching comments:', commentsError)
        throw commentsError
      }

      if (!topLevelComments || topLevelComments.length === 0) {
        return { comments: [], hasMore: false }
      }

      // Get all replies for these top-level comments
      const topLevelCommentIds = topLevelComments.map(c => c.id)
      const { data: replies, error: repliesError } = await supabase
        .from('motion_comments')
        .select('*')
        .in('parent_comment_id', topLevelCommentIds)
        .order('created_at', { ascending: true })

      if (repliesError) {
        console.error('Error fetching replies:', repliesError)
      }

      // Get unique user IDs from all comments
      const allComments = [...topLevelComments, ...(replies || [])]
      const userIds = [...new Set(allComments.map(comment => comment.user_id).filter(Boolean))]

      // Fetch profiles for all users
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, display_name, full_name, username, avatar_url, user_role')
        .in('id', userIds)
        .neq('user_role', 'admin')

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError)
      }

      // Combine comments with profile data
      const commentsWithProfiles = topLevelComments.map(comment => ({
        ...comment,
        profile: profiles?.find(profile => profile.id === comment.user_id) || null,
        replies: (replies || [])
          .filter(reply => reply.parent_comment_id === comment.id)
          .map(reply => ({
            ...reply,
            profile: profiles?.find(profile => profile.id === reply.user_id) || null
          }))
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      }))

      return { 
        comments: commentsWithProfiles, 
        hasMore: topLevelComments.length === COMMENTS_PER_PAGE 
      }
    },
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.hasMore ? allPages.length : undefined
    },
    initialPageParam: 0,
    enabled: !!motionId,
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}

export const useCommentCount = (motionId: string) => {
  return useQuery({
    queryKey: ['commentCount', motionId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('motion_comments')
        .select('*', { count: 'exact', head: true })
        .eq('motion_id', motionId)

      if (error) {
        console.error('Error fetching comment count:', error)
        throw error
      }

      return count || 0
    },
    enabled: !!motionId,
    staleTime: 1000 * 60 * 5, // 5 minutes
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
      // user_id wordt niet meegestuurd: de server leidt die af uit het token
      // en weigert reacties op moties van een andere gemeente.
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
      // Invalidate both infinite comments and comment count
      queryClient.invalidateQueries({ queryKey: ['infiniteComments', variables.motionId] })
      queryClient.invalidateQueries({ queryKey: ['commentCount', variables.motionId] })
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
      // Invalidate all comment-related queries
      queryClient.invalidateQueries({ queryKey: ['infiniteComments'] })
      queryClient.invalidateQueries({ queryKey: ['commentCount'] })
    }
  })
}