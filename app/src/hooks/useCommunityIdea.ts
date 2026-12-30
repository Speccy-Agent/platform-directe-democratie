import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CommunityComment,
  CommunityCommentDirection,
  CommunityIdeaDetail,
  CommunityVoteChoice,
} from '@/types/community'
import {
  createCommunityComment,
  getCommunityIdea,
  voteCommunityComment,
  voteCommunityIdea,
} from '@/lib/communityApi'
import { showErrorToast } from '@/lib/apiError'

/** Detail van één community-idee (incl. stemmen, comments en taak). */
export const useCommunityIdea = (id: string | undefined) => {
  return useQuery<CommunityIdeaDetail>({
    queryKey: ['community-idea', id],
    queryFn: () => getCommunityIdea(id as string),
    enabled: Boolean(id),
    retry: 1,
  })
}

/** Stem op een idee (voor / tegen / onthouden). */
export const useVoteCommunityIdea = (id: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (keuze: CommunityVoteChoice) => voteCommunityIdea(id, keuze),
    onSuccess: (_data, keuze) => {
      queryClient.invalidateQueries({ queryKey: ['community-idea', id] })
      queryClient.invalidateQueries({ queryKey: ['community-ideas'] })
      queryClient.invalidateQueries({ queryKey: ['community-stats'] })
      toast.success(
        keuze === 'voor'
          ? 'Je stem (voor) is vastgelegd'
          : keuze === 'tegen'
            ? 'Je stem (tegen) is vastgelegd'
            : 'Je stem (onthouden) is vastgelegd',
      )
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Fout bij het stemmen')
    },
  })
}

/** Plaats een comment (optioneel als reactie op een ander comment). */
export const useCreateCommunityComment = (ideeId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      body,
      parentCommentId,
    }: {
      body: string
      parentCommentId?: string
    }) => createCommunityComment(ideeId, body, parentCommentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-idea', ideeId] })
      queryClient.invalidateQueries({ queryKey: ['community-ideas'] })
      toast.success('Je reactie is geplaatst')
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Er ging iets mis bij het plaatsen van je reactie')
    },
  })
}

/** Stem op een comment (omhoog/omlaag). */
export const useVoteCommunityComment = (ideeId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      commentId,
      richting,
    }: {
      commentId: string
      richting: CommunityCommentDirection
    }) => voteCommunityComment(commentId, richting),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-idea', ideeId] })
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Fout bij het stemmen op de reactie')
    },
  })
}

export type { CommunityComment, CommunityIdeaDetail }
