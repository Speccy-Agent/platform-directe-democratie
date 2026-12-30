import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

export interface GemeenteCardStats {
  /** Aantal burgerstemmen op de motie. */
  voteCount: number
  /** Aantal reacties op de motie. */
  commentCount: number
  votes_voor: number
  votes_tegen: number
}

const leeg = (): GemeenteCardStats => ({
  voteCount: 0,
  commentCount: 0,
  votes_voor: 0,
  votes_tegen: 0,
})

/**
 * Haalt in bulk op hoeveel stemmen en reacties de moties hebben.
 *
 * De kaarten zelf doen geen eigen verzoek: anders zou een lijst van 500
 * moties 500 aparte verzoeken doen. We vragen de tellingen op in blokken
 * van 200 ids.
 */
export const useGemeenteCardStats = (ids: string[]) => {
  const uniek = Array.from(new Set(ids.filter(Boolean))).sort()

  return useQuery({
    queryKey: ['gemeente-card-stats', uniek.join(',')],
    queryFn: async (): Promise<Record<string, GemeenteCardStats>> => {
      const stats: Record<string, GemeenteCardStats> = {}
      const BLOK = 200

      for (let i = 0; i < uniek.length; i += BLOK) {
        const blok = uniek.slice(i, i + BLOK)

        const [stemmen, reacties] = await Promise.all([
          supabase
            .from('motion_votes')
            .select('motion_id,vote_type')
            .in('motion_id', blok),
          supabase
            .from('motion_comments')
            .select('motion_id')
            .in('motion_id', blok),
        ])

        if (stemmen.error) console.warn('Stemmen tellen mislukt:', stemmen.error)
        if (reacties.error) console.warn('Reacties tellen mislukt:', reacties.error)

        for (const stem of (stemmen.data || []) as Array<{
          motion_id: string
          vote_type: string
        }>) {
          const s = stats[stem.motion_id] || (stats[stem.motion_id] = leeg())
          s.voteCount += 1
          if (stem.vote_type === 'voor') s.votes_voor += 1
          if (stem.vote_type === 'tegen') s.votes_tegen += 1
        }

        for (const reactie of (reacties.data || []) as Array<{ motion_id: string }>) {
          const s = stats[reactie.motion_id] || (stats[reactie.motion_id] = leeg())
          s.commentCount += 1
        }
      }

      return stats
    },
    enabled: uniek.length > 0,
    staleTime: 60 * 1000,
  })
}
