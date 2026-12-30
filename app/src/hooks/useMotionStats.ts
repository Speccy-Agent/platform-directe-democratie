import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

export interface MotionStats {
  voteCount: number
  commentCount: number
  signatureCount?: number
}

export const useMotionStats = (motionId: string, motionType: string) => {
  return useQuery({
    queryKey: ['motion-stats', motionId],
    queryFn: async (): Promise<MotionStats> => {
      // Get vote count
      const { data: votes, error: votesError } = await supabase
        .from('motion_votes')
        .select('id')
        .eq('motion_id', motionId)

      if (votesError) {
        console.error('Error fetching votes:', votesError)
      }

      // Get comment count
      const { data: comments, error: commentsError } = await supabase
        .from('motion_comments')
        .select('id')
        .eq('motion_id', motionId)

      if (commentsError) {
        console.error('Error fetching comments:', commentsError)
      }

      // Get signature count for burgerinitiatieven
      let signatureCount = 0
      if (motionType === 'burgerinitiatief') {
        const { data: signatures, error: signaturesError } = await supabase
          .from('motion_signatures')
          .select('id')
          .eq('motion_id', motionId)

        if (signaturesError) {
          console.error('Error fetching signatures:', signaturesError)
        } else {
          signatureCount = signatures?.length || 0
        }
      }

      return {
        voteCount: votes?.length || 0,
        commentCount: comments?.length || 0,
        signatureCount: motionType === 'burgerinitiatief' ? signatureCount : undefined
      }
    },
    enabled: !!motionId
  })
}

export const useBulkMotionStats = (motions: Array<{ id: string; type: string }>) => {
  return useQuery({
    queryKey: ['bulk-motion-stats', motions.map(m => m.id).join(',')],
    queryFn: async (): Promise<Record<string, MotionStats>> => {
      const stats: Record<string, MotionStats> = {}
      
      if (motions.length === 0) return stats

      const motionIds = motions.map(m => m.id)

      // Bulk fetch votes
      const { data: votes } = await supabase
        .from('motion_votes')
        .select('motion_id')
        .in('motion_id', motionIds)

      // Bulk fetch comments
      const { data: comments } = await supabase
        .from('motion_comments')
        .select('motion_id')
        .in('motion_id', motionIds)

      // Bulk fetch signatures for burgerinitiatieven
      const burgerinitiatiefIds = motions
        .filter(m => m.type === 'burgerinitiatief')
        .map(m => m.id)
      
      let signatures: any[] = []
      if (burgerinitiatiefIds.length > 0) {
        const { data: sigs } = await supabase
          .from('motion_signatures')
          .select('motion_id')
          .in('motion_id', burgerinitiatiefIds)
        signatures = sigs || []
      }

      // Aggregate data per motion
      for (const motion of motions) {
        const motionVotes = votes?.filter(v => v.motion_id === motion.id) || []
        const motionComments = comments?.filter(c => c.motion_id === motion.id) || []
        const motionSignatures = signatures?.filter(s => s.motion_id === motion.id) || []

        stats[motion.id] = {
          voteCount: motionVotes.length,
          commentCount: motionComments.length,
          signatureCount: motion.type === 'burgerinitiatief' ? motionSignatures.length : undefined
        }
      }

      return stats
    },
    enabled: motions.length > 0
  })
}