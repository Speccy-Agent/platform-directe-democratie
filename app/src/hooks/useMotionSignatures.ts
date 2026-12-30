
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'
import { getErrorMessage, getErrorStatus, showErrorToast } from '@/lib/apiError'

/** Fout van de API-adapter, met de HTTP-status van het mislukte verzoek. */
type ApiError = Error & { code?: string; status?: number }

export interface MotionSignature {
  id: string
  motion_id: string
  user_id: string
  created_at: string
}

export const useMotionSignatures = (motionId: string) => {
  return useQuery({
    queryKey: ['motion-signatures', motionId],
    queryFn: async (): Promise<MotionSignature[]> => {
      const { data, error } = await supabase
        .from('motion_signatures')
        .select('*')
        .eq('motion_id', motionId)

      if (error) throw error
      return data || []
    },
    enabled: !!motionId
  })
}

export const useAddSignature = () => {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (motionId: string) => {
      if (!user) throw new Error('Je moet ingelogd zijn om te ondertekenen')

      // user_id wordt niet meegestuurd: de server leidt die af uit het token
      // en weigert handtekeningen op moties van een andere gemeente.
      const { data, error } = await supabase
        .from('motion_signatures')
        .insert({
          motion_id: motionId
        })
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_, motionId) => {
      queryClient.invalidateQueries({ queryKey: ['motion-signatures', motionId] })
      queryClient.invalidateQueries({ queryKey: ['motion-with-stats', motionId] })
      toast.success('Handtekening toegevoegd!')
    },
    onError: (error: ApiError) => {
      // De servermelding heeft altijd voorrang; de generieke foutmelding
      // tonen we alleen als de server niks bruikbaars teruggaf.
      if (error?.code === '23505') {
        toast.error('Je hebt dit burgerinitiatief al ondertekend')
        return
      }
      const status = getErrorStatus(error)
      if (status === 409) {
        toast.error(getErrorMessage(error, 'Je hebt dit burgerinitiatief al ondertekend'))
        return
      }
      showErrorToast(error, 'Fout bij het toevoegen van handtekening')
    }
  })
}

export const useRemoveSignature = () => {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (motionId: string) => {
      if (!user) throw new Error('Je moet ingelogd zijn om je handtekening in te trekken')

      // user_id wordt hier alleen gebruikt als filter om de eigen
      // handtekening te vinden; de server leidt de gebruiker zelf af.
      const { error } = await supabase
        .from('motion_signatures')
        .delete()
        .eq('motion_id', motionId)
        .eq('user_id', user.id)

      if (error) throw error
    },
    onSuccess: (_, motionId) => {
      queryClient.invalidateQueries({ queryKey: ['motion-signatures', motionId] })
      queryClient.invalidateQueries({ queryKey: ['motion-with-stats', motionId] })
      toast.success('Handtekening ingetrokken')
    },
    onError: (error: ApiError) => {
      showErrorToast(error, 'Fout bij het intrekken van handtekening')
    }
  })
}
