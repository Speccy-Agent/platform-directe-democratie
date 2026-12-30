
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

export interface VoteStats {
  votes_voor: number
  votes_tegen: number
  votes_onthouden: number
  total_votes: number
  signatures_count?: number
  required_signatures?: number
}

export const useVoteStats = (motionId: string, motionType: string) => {
  return useQuery({
    queryKey: ['vote-stats', motionId],
    queryFn: async (): Promise<VoteStats> => {
      if (motionType === 'burgerinitiatief') {
        // For citizen initiatives, count signatures and get required signatures
        const [signaturesResponse, motionResponse] = await Promise.all([
          supabase
            .from('motion_signatures')
            .select('id')
            .eq('motion_id', motionId),
          supabase
            .from('motions')
            .select('required_signatures')
            .eq('id', motionId)
            .single()
        ])

        if (signaturesResponse.error) {
          console.error('Error fetching signatures:', signaturesResponse.error)
          return {
            votes_voor: 0,
            votes_tegen: 0,
            votes_onthouden: 0,
            total_votes: 0,
            signatures_count: 0,
            required_signatures: 250
          }
        }

        return {
          votes_voor: 0,
          votes_tegen: 0,
          votes_onthouden: 0,
          total_votes: 0,
          signatures_count: signaturesResponse.data?.length || 0,
          required_signatures: motionResponse.data?.required_signatures || 250
        }
      } else {
        // For regular motions, count votes
        const { data: votes, error: votesError } = await supabase
          .from('motion_votes')
          .select('vote_type')
          .eq('motion_id', motionId)

        if (votesError) {
          console.error('Error fetching votes:', votesError)
          return {
            votes_voor: 0,
            votes_tegen: 0,
            votes_onthouden: 0,
            total_votes: 0
          }
        }

        const votes_voor = votes?.filter(v => v.vote_type === 'voor').length || 0
        const votes_tegen = votes?.filter(v => v.vote_type === 'tegen').length || 0
        const votes_onthouden = votes?.filter(v => v.vote_type === 'onthouden').length || 0

        return {
          votes_voor,
          votes_tegen,
          votes_onthouden,
          total_votes: votes_voor + votes_tegen + votes_onthouden
        }
      }
    },
    enabled: !!motionId
  })
}

export const useBulkVoteStats = (motions: Array<{ id: string; type: string }>) => {
  return useQuery({
    queryKey: ['bulk-vote-stats', motions.map(m => m.id).join(',')],
    queryFn: async (): Promise<Record<string, VoteStats>> => {
      const stats: Record<string, VoteStats> = {}

      for (const motion of motions) {
        if (motion.type === 'burgerinitiatief') {
          const [signaturesResponse, motionResponse] = await Promise.all([
            supabase
              .from('motion_signatures')
              .select('id')
              .eq('motion_id', motion.id),
            supabase
              .from('motions')
              .select('required_signatures')
              .eq('id', motion.id)
              .single()
          ])

          stats[motion.id] = {
            votes_voor: 0,
            votes_tegen: 0,
            votes_onthouden: 0,
            total_votes: 0,
            signatures_count: signaturesResponse.data?.length || 0,
            required_signatures: motionResponse.data?.required_signatures || 250
          }
        } else {
          const { data: votes } = await supabase
            .from('motion_votes')
            .select('vote_type')
            .eq('motion_id', motion.id)

          const votes_voor = votes?.filter(v => v.vote_type === 'voor').length || 0
          const votes_tegen = votes?.filter(v => v.vote_type === 'tegen').length || 0
          const votes_onthouden = votes?.filter(v => v.vote_type === 'onthouden').length || 0

          stats[motion.id] = {
            votes_voor,
            votes_tegen,
            votes_onthouden,
            total_votes: votes_voor + votes_tegen + votes_onthouden
          }
        }
      }

      return stats
    },
    enabled: motions.length > 0
  })
}
