
import { useQuery } from '@tanstack/react-query'
import { supabase, Motion, getMotionBySlugOrId } from '@/lib/supabase'

interface MotionWithStats extends Motion {
  actual_participant_count: number
  actual_reaction_count: number
  calculated_days_remaining: number
}

export const useMotionWithStats = (identifier: string) => {
  return useQuery({
    queryKey: ['motion-with-stats', identifier],
    queryFn: async (): Promise<MotionWithStats | null> => {
      if (!identifier || identifier === ':id') {
        throw new Error('Invalid motion identifier')
      }
      
      try {
        // Use the getMotionBySlugOrId function to support both slugs and UUIDs
        const { data: motion, error: motionError } = await getMotionBySlugOrId(identifier)

        if (motionError) throw motionError

        let participantCount = 0

        if (motion.type === 'burgerinitiatief') {
          // For citizen initiatives, count signatures
          const { data: signatures, error: signaturesError } = await supabase
            .from('motion_signatures')
            .select('user_id')
            .eq('motion_id', motion.id)

          if (signaturesError) console.warn('Error fetching signatures:', signaturesError)
          participantCount = signatures ? signatures.length : 0
        } else {
          // For regular motions, count unique voters
          const { data: votes, error: votesError } = await supabase
            .from('motion_votes')
            .select('user_id')
            .eq('motion_id', motion.id)

          if (votesError) console.warn('Error fetching votes:', votesError)
          const uniqueParticipants = votes ? new Set(votes.map(v => v.user_id)).size : 0
          participantCount = uniqueParticipants
        }

        // Get reaction count
        const { data: comments, error: commentsError } = await supabase
          .from('motion_comments')
          .select('id')
          .eq('motion_id', motion.id)

        if (commentsError) console.warn('Error fetching comments:', commentsError)

        // Calculate days remaining
        const calculateDaysRemaining = (deadlineDate: string | null) => {
          if (!deadlineDate) return 0
          const deadline = new Date(deadlineDate)
          const today = new Date()
          const diffTime = deadline.getTime() - today.getTime()
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
          return Math.max(0, diffDays)
        }

        const totalComments = comments ? comments.length : 0
        const daysRemaining = calculateDaysRemaining(motion.deadline_date)

        return {
          ...motion,
          actual_participant_count: participantCount,
          actual_reaction_count: totalComments,
          calculated_days_remaining: daysRemaining
        }
      } catch (error) {
        console.error('Failed to fetch motion with stats:', error)
        throw error
      }
    },
    enabled: !!identifier && identifier !== ':id'
  })
}
