import { supabase } from '@/integrations/comotie-api/client'
import { RoleId } from '@/constants/roles'

export { supabase }

// Database types
// De rollenlijst is canoniek in src/constants/roles.ts.
export type UserRole = RoleId

export interface Motion {
  id: string
  title: string
  category: string
  policy_fields?: string | null
  type: string
  status: string
  days_remaining: number
  participant_count: number
  reaction_count: number
  author: string
  gemeente: string
  created_at: string
  updated_at: string
  video_url?: string
  video_type?: 'youtube' | 'vimeo' | null
  voting_enabled: boolean
  is_draft?: boolean
  submission_date?: string
  deadline_date?: string
  short_description: string
  full_description: string
  simplified_description?: string
  submitter_name?: string
  council_member_name?: string
  party_name?: string
  slug?: string
  required_signatures?: number
}

export interface UserProfile {
  id: string
  username?: string
  full_name?: string
  user_role: UserRole
  gemeente?: string
  party_name?: string
  is_admin: boolean
  avatar_url?: string
  phone_number?: string
  phone_verified?: boolean
  date_of_birth?: string
  profile_completed?: boolean
  terms_accepted?: boolean
  motion_submissions_this_month?: number
  privacy_settings?: any
  created_at: string
  updated_at: string
}

export interface MotionVote {
  id: string
  motion_id: string
  user_id: string
  vote_type: 'voor' | 'tegen' | 'onthouden'
  created_at: string
}

export interface MotionComment {
  id: string
  motion_id: string
  user_id: string
  comment_text: string
  upvotes: number
  created_at: string
  updated_at: string
}

export interface MotionAttachment {
  id: string
  motion_id: string
  filename: string
  file_url: string
  file_type: string
  file_size?: number
  uploaded_at: string
}

// Utility function to generate URL-friendly slugs
export const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

// Utility function to get motion by slug or ID
export const getMotionBySlugOrId = async (identifier: string) => {
  // First try to find by slug
  let { data, error } = await supabase
    .from('motions')
    .select('*')
    .eq('slug', identifier)
    .single()

  // If not found by slug, try by ID (for backward compatibility)
  if (error || !data) {
    const result = await supabase
      .from('motions')
      .select('*')
      .eq('id', identifier)
      .single()
    
    data = result.data
    error = result.error
  }

  return { data, error }
}
