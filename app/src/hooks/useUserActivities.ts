
import { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'

interface Activity {
  id: string
  activity_type: string
  activity_description: string
  created_at: string
  related_motion_id?: string
  related_comment_id?: string
  metadata?: any
}

export const useUserActivities = (userId: string) => {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return

    const fetchActivities = async () => {
      try {
        const { data, error } = await supabase
          .from('user_activities')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(20)

        if (error) {
          console.error('Error fetching activities:', error)
          setError('Fout bij het laden van activiteiten')
          return
        }

        setActivities(data || [])
      } catch (err) {
        console.error('Error:', err)
        setError('Er ging iets mis bij het laden van activiteiten')
      } finally {
        setLoading(false)
      }
    }

    fetchActivities()
  }, [userId])

  return { activities, loading, error }
}
