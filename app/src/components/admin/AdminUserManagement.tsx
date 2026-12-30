
import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Shield } from 'lucide-react'
import { UserRole } from '@/contexts/AuthContext'
import { AdminUser } from '@/types/adminUser'
import { useAdminUserManagement } from '@/hooks/useAdminUserManagement'
import { UserTable } from './UserTable'
import { UserDetailDialog } from './UserDetailDialog'
import { AdminCreateUserDialog } from './AdminCreateUserDialog'

const AdminUserManagement = () => {
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false)

  const {
    users,
    loading,
    fetchUsers,
    blockUser,
    unblockUser,
    updateUserStatus,
    updateUserRole
  } = useAdminUserManagement()

  const handleUserSelect = (user: AdminUser) => {
    setSelectedUser(user)
    setIsDetailDialogOpen(true)
  }

  const handleUpdateUserStatus = async (userId: string, status: string) => {
    await updateUserStatus(userId, status)
    
    if (selectedUser && selectedUser.id === userId) {
      setSelectedUser(prevUser => 
        prevUser ? { ...prevUser, verification_status: status } : null
      )
    }
  }

  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    await updateUserRole(userId, role)
    
    if (selectedUser && selectedUser.id === userId) {
      setSelectedUser(prevUser => 
        prevUser ? { ...prevUser, user_role: role } : null
      )
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-pulse">Gebruikers laden...</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Admin Gebruikers Beheer ({users.length} gebruikers)
            </span>
            <AdminCreateUserDialog onCreated={fetchUsers} />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <UserTable
            users={users}
            onUserSelect={handleUserSelect}
            onBlockUser={blockUser}
            onUnblockUser={unblockUser}
          />
        </CardContent>
      </Card>

      <UserDetailDialog
        user={selectedUser}
        isOpen={isDetailDialogOpen}
        onClose={() => {
          setIsDetailDialogOpen(false)
          setSelectedUser(null)
        }}
        onStatusChange={handleUpdateUserStatus}
        onRoleChange={handleUpdateUserRole}
      />
    </div>
  )
}

export default AdminUserManagement
