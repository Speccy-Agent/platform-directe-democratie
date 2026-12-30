import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase, MotionVote } from '@/lib/supabase'
import { showErrorToast } from '@/lib/apiError'

export const useMotionVotes = (motionId: string) => {
  return useQuery({
    queryKey: ['motion-votes', motionId],
    queryFn: async (): Promise<{ votes: MotionVote[], counts: { voor: number, tegen: number, onthouden: number } }> => {
      const { data, error } = await supabase
        .from('motion_votes')
        .select('*')
        .eq('motion_id', motionId)

      if (error) {
        console.error('Error fetching votes:', error)
        throw error
      }

      const votes = data || []
      const counts = {
        voor: votes.filter(v => v.vote_type === 'voor').length,
        tegen: votes.filter(v => v.vote_type === 'tegen').length,
        onthouden: votes.filter(v => v.vote_type === 'onthouden').length
      }

      return { votes, counts }
    },
    enabled: !!motionId
  })
}

export const useVoteMotion = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ motionId, voteType, userId }: { motionId: string, voteType: 'voor' | 'tegen' | 'onthouden', userId?: string }) => {
      // user_id wordt niet meegestuurd: de server leidt die af uit het token.
      // We gebruiken de eigen user_id alleen lokaal, om te bepalen of er al
      // een stem bestaat die bijgewerkt moet worden.
      let existingVote: Record<string, unknown> | null = null
      if (userId) {
        const { data } = await supabase
          .from('motion_votes')
          .select('*')
          .eq('motion_id', motionId)
          .eq('user_id', userId)
          .maybeSingle()
        existingVote = data || null
      }

      if (existingVote) {
        // Update existing vote
        const { error } = await supabase
          .from('motion_votes')
          .update({ vote_type: voteType })
          .eq('id', existingVote.id)

        if (error) throw error
      } else {
        // Create new vote (de server vult user_id zelf in)
        const { error } = await supabase
          .from('motion_votes')
          .insert({ motion_id: motionId, vote_type: voteType })

        if (error) throw error
      }
    },
    onSuccess: (_, { motionId }) => {
      queryClient.invalidateQueries({ queryKey: ['motion-votes', motionId] })
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Fout bij het stemmen')
    }
  })
}
