import { useQuery } from '@tanstack/react-query'
import {
  CommunityIdea,
  CommunityIdeaFilters,
  CommunityStats,
} from '@/types/community'
import { getCommunityStats, listCommunityIdeas } from '@/lib/communityApi'

/**
 * Lijst van community-ideeën.
 *
 * De filters (status, sortering, paginering) staan in de query-key, zodat
 * een filterwijziging automatisch een nieuwe fetch triggert.
 */
export const useCommunityIdeas = (filters: CommunityIdeaFilters) => {
  return useQuery<CommunityIdea[]>({
    queryKey: ['community-ideas', filters],
    queryFn: () => listCommunityIdeas(filters),
    staleTime: 30_000,
    retry: 1,
  })
}

/** Aggregaten over alle community-ideeën (aantallen per status, stemmen). */
export const useCommunityStats = () => {
  return useQuery<CommunityStats>({
    queryKey: ['community-stats'],
    queryFn: () => getCommunityStats(),
    staleTime: 60_000,
    retry: 1,
  })
}
