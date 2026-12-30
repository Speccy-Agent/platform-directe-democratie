import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { Motion } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'

export const useMotions = () => {
  const { userGemeente, isAdmin, user, loading: authLoading } = useAuth()

  return useQuery({
    queryKey: ['motions', userGemeente, isAdmin, user?.id],
    queryFn: async (): Promise<Motion[]> => {
      console.log('🔍 Fetching motions with params:', { userGemeente, isAdmin, userId: user?.id })
      
      let query = supabase
        .from('motions')
        .select('*')
        .eq('is_draft', false)
        .order('created_at', { ascending: false })

      // De gemeente zit níet in deze query: die gebeurt server-side. De
      // API zet de scope op LOWER(gemeente) van het profiel, en alleen
      // voor een burger, raadslid of griffier. Een beheerder of moderator
      // ziet alles, en een anonieme bezoeker ziet alles.
      //
      // De client hoeft dus niet te filteren op gemeente; de server
      // beslist. De profielgemeente loopt daarom in het queryKey mee,
      // zodat de lijst opnieuw ophaalt als die wisselt.

      const { data, error } = await query

      if (error) {
        console.error('❌ Error fetching motions:', error)
        throw error
      }

      console.log('✅ Fetched motions:', data?.length || 0)

      return data?.map(motion => ({
        id: motion.id,
        title: motion.title,
        category: motion.category,
        policy_fields: motion.policy_fields,
        simplified_description: motion.simplified_description,
        type: motion.type,
        status: motion.status,
        days_remaining: motion.days_remaining,
        participant_count: motion.participant_count || 0,
        reaction_count: motion.reaction_count || 0,
        author: motion.author,
        gemeente: motion.gemeente,
        created_at: motion.created_at || '',
        updated_at: motion.updated_at || '',
        video_url: motion.video_url,
        video_type: motion.video_type as 'youtube' | 'vimeo' | null,
        voting_enabled: motion.voting_enabled,
        is_draft: motion.is_draft,
        submission_date: motion.submission_date,
        deadline_date: motion.deadline_date,
        short_description: motion.short_description || '',
        full_description: motion.full_description || '',
        submitter_name: motion.submitter_name,
        council_member_name: motion.council_member_name,
        party_name: motion.party_name,
        slug: motion.slug
      })) || []
    },
    enabled: !authLoading // Only run query when auth is not loading
  })
}

export const useMotionsByGemeente = (gemeente?: string) => {
  return useQuery({
    queryKey: ['motions', 'gemeente', gemeente],
    queryFn: async (): Promise<Motion[]> => {
      const { data, error } = await supabase
        .from('motions')
        .select('*')
        .eq('is_draft', false)
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching motions by gemeente:', error)
        throw error
      }

      return data?.map(motion => ({
        id: motion.id,
        title: motion.title,
        category: motion.category,
        policy_fields: motion.policy_fields,
        simplified_description: motion.simplified_description,
        type: motion.type,
        status: motion.status,
        days_remaining: motion.days_remaining,
        participant_count: motion.participant_count || 0,
        reaction_count: motion.reaction_count || 0,
        author: motion.author,
        gemeente: motion.gemeente,
        created_at: motion.created_at || '',
        updated_at: motion.updated_at || '',
        video_url: motion.video_url,
        video_type: motion.video_type as 'youtube' | 'vimeo' | null,
        voting_enabled: motion.voting_enabled,
        is_draft: motion.is_draft,
        submission_date: motion.submission_date,
        deadline_date: motion.deadline_date,
        short_description: motion.short_description || '',
        full_description: motion.full_description || '',
        submitter_name: motion.submitter_name,
        council_member_name: motion.council_member_name,
        party_name: motion.party_name,
        slug: motion.slug
      })) || []
    },
    enabled: !!gemeente
  })
}
