
import { useQuery } from '@tanstack/react-query'
import { supabase, Motion } from '@/lib/supabase'

export const useMotion = (id: string) => {
  console.log('useMotion called with id:', id)
  
  return useQuery({
    queryKey: ['motion', id],
    queryFn: async (): Promise<Motion | null> => {
      console.log('Fetching motion with id:', id)
      
      if (!id || id === ':id') {
        console.error('Invalid id provided:', id)
        throw new Error('Invalid motion ID')
      }
      
      try {
        const { data, error } = await supabase
          .from('motions')
          .select('*')
          .eq('id', id)
          .single()

        if (error) {
          console.error('Error fetching motion:', error)
          throw error
        }

        console.log('Successfully fetched motion:', data)
        return data
      } catch (error) {
        console.error('Failed to fetch motion:', error)
        throw error
      }
    },
    enabled: !!id && id !== ':id'
  })
}
