import { useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

/**
 * Laat één archiefmotie vereenvoudigen tot een burger-vriendelijke versie.
 *
 * De bulkverwerking op de server vult dit al voor de meeste moties. Deze
 * hook is voor de moties die nog niet aan de beurt zijn geweest, of waarvan
 * de tekst nog ontbreekt.
 */
export const useSimplifyGemeenteMotie = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (invoer: {
      notubizId: string
      gemeenteSlug: string
    }): Promise<string> => {
      const { data, error } = await supabase.functions.invoke(
        'simplify-gemeente-motion-text',
        {
          body: {
            notubizId: invoer.notubizId,
            gemeenteSlug: invoer.gemeenteSlug,
          },
        }
      )

      if (error) throw error
      const tekst = (data && (data.simplifiedText || data.simplified_text)) || ''
      if (!tekst) {
        throw new Error('Er is geen burger-vriendelijke versie teruggekomen')
      }
      return String(tekst)
    },
    onSuccess: (_tekst, invoer) => {
      queryClient.invalidateQueries({
        queryKey: ['gemeente_motie', invoer.gemeenteSlug, invoer.notubizId],
      })
    },
  })
}
