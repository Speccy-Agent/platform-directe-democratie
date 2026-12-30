import { UserRole } from '@/contexts/AuthContext'

export interface AdminUser {
  id: string
  email?: string
  created_at: string
  username?: string
  full_name?: string
  display_name?: string
  is_admin: boolean
  user_role: UserRole
  gemeente?: string
  party_name?: string
  verification_status?: string
  verification_document_url?: string
  avatar_url?: string
  phone_number?: string
  bio?: string
  terms_accepted?: boolean
  profile_completed?: boolean
  linkedin_profile_url?: string
  linkedin_verified?: boolean
  account_status?: string
  blocked_at?: string
  blocked_reason?: string
}