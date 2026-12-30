
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

interface MotionAttachment {
  id: string
  motion_id: string
  filename: string
  file_url: string
  file_type: string
  file_size?: number
  uploaded_at: string
}

export const useMotionAttachments = (motionId: string) => {
  return useQuery({
    queryKey: ['motion-attachments', motionId],
    queryFn: async (): Promise<MotionAttachment[]> => {
      const { data, error } = await supabase
        .from('motion_attachments')
        .select('*')
        .eq('motion_id', motionId)
        .order('uploaded_at', { ascending: false })

      if (error) {
        console.error('Error fetching attachments:', error)
        throw error
      }

      return data || []
    },
    enabled: !!motionId
  })
}
