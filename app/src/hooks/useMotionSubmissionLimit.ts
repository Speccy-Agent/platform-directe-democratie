
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { useAuth } from '@/contexts/AuthContext'

export const useMotionSubmissionLimit = () => {
  const { user, userRole } = useAuth()

  return useQuery({
    queryKey: ['motion-submission-limit', user?.id],
    queryFn: async () => {
      if (!user) return { canSubmit: false, remainingSubmissions: 0, isUnlimited: false }

      // Admins and moderators have unlimited submissions
      if (userRole === 'admin' || userRole === 'moderator') {
        return { canSubmit: true, remainingSubmissions: -1, isUnlimited: true }
      }

      // For regular users (burger role), check monthly limit
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('motion_submissions_this_month')
        .eq('id', user.id)
        .single()

      if (error) {
        console.error('Error fetching submission count:', error)
        return { canSubmit: false, remainingSubmissions: 0, isUnlimited: false }
      }

      const submissionsThisMonth = profile?.motion_submissions_this_month || 0
      const maxSubmissions = 3
      const remainingSubmissions = Math.max(0, maxSubmissions - submissionsThisMonth)

      return {
        canSubmit: submissionsThisMonth < maxSubmissions,
        remainingSubmissions,
        isUnlimited: false,
        submissionsThisMonth
      }
    },
    enabled: !!user
  })
}
