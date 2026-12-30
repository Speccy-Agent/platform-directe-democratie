import { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'
import { toast } from 'sonner'
import { UserRole } from '@/contexts/AuthContext'
import { AdminUser } from '@/types/adminUser'

export const useAdminUserManagement = () => {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(false)

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const { data: profiles, error: profilesError } = await supabase
        .rpc('get_user_profiles_with_emails')

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError)
        toast.error('Fout bij het ophalen van gebruikersprofielen')
        setLoading(false)
        return
      }

      const transformedUsers = profiles?.map(profile => ({
        id: profile.id,
        email: profile.email || 'Geen email',
        created_at: profile.created_at,
        username: profile.username,
        full_name: profile.full_name,
        display_name: profile.display_name,
        is_admin: profile.is_admin || false,
        user_role: profile.user_role || 'burger',
        gemeente: profile.gemeente,
        party_name: profile.party_name,
        verification_status: profile.verification_status,
        verification_document_url: profile.verification_document_url,
        avatar_url: profile.avatar_url,
        phone_number: profile.phone_number,
        bio: profile.bio,
        terms_accepted: profile.terms_accepted,
        profile_completed: profile.profile_completed,
        linkedin_profile_url: profile.linkedin_profile_url,
        linkedin_verified: profile.linkedin_verified,
        account_status: profile.account_status || 'active',
        blocked_at: profile.blocked_at,
        blocked_reason: profile.blocked_reason
      })) || []

      setUsers(transformedUsers)
    } catch (error) {
      console.error('Error fetching users:', error)
      toast.error('Fout bij het ophalen van gebruikers')
    }
    setLoading(false)
  }

  const blockUser = async (userId: string, reason: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          account_status: 'blocked',
          blocked_at: new Date().toISOString(),
          blocked_reason: reason
        })
        .eq('id', userId)

      if (error) {
        console.error('Error blocking user:', error)
        toast.error('Fout bij het blokkeren van gebruiker')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, account_status: 'blocked', blocked_at: new Date().toISOString(), blocked_reason: reason }
            : user
        )
      )

      toast.success('Gebruiker geblokkeerd')
      fetchUsers()
    } catch (error) {
      console.error('Error blocking user:', error)
      toast.error('Fout bij het blokkeren van gebruiker')
    }
  }

  const unblockUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          account_status: 'active',
          blocked_at: null,
          blocked_reason: null
        })
        .eq('id', userId)

      if (error) {
        console.error('Error unblocking user:', error)
        toast.error('Fout bij het deblokkeren van gebruiker')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, account_status: 'active', blocked_at: undefined, blocked_reason: undefined }
            : user
        )
      )

      toast.success('Gebruiker gedeblokkeerd')
      fetchUsers()
    } catch (error) {
      console.error('Error unblocking user:', error)
      toast.error('Fout bij het deblokkeren van gebruiker')
    }
  }

  const updateUserStatus = async (userId: string, status: string) => {
    try {
      console.log('Admin updating verification status:', { userId, status })
      
      const { error } = await supabase
        .from('profiles')
        .update({ verification_status: status })
        .eq('id', userId)

      if (error) {
        console.error('Error updating user status:', error)
        toast.error('Fout bij het bijwerken van gebruikersstatus')
        return
      }

      await fetchUsers()
      toast.success('Gebruikersstatus bijgewerkt')
    } catch (error) {
      console.error('Error updating user status:', error)
      toast.error('Fout bij het bijwerken van gebruikersstatus')
    }
  }

  const updateUserRole = async (userId: string, role: UserRole) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ user_role: role })
        .eq('id', userId)
        .select()
        .maybeSingle()

      if (error) {
        console.error('Error updating user role:', error)
        toast.error('Fout bij het bijwerken van gebruikersrol: ' + error.message)
        return
      }

      if (!data) {
        console.error('No user found with ID:', userId)
        toast.error('Gebruiker niet gevonden')
        return
      }

      setUsers(prevUsers => 
        prevUsers.map(user => 
          user.id === userId 
            ? { ...user, user_role: role }
            : user
        )
      )
      
      toast.success('Gebruikersrol succesvol bijgewerkt')
    } catch (error) {
      console.error('Error updating user role:', error)
      toast.error('Onverwachte fout bij het bijwerken van gebruikersrol')
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  return {
    users,
    loading,
    fetchUsers,
    blockUser,
    unblockUser,
    updateUserStatus,
    updateUserRole
  }
}