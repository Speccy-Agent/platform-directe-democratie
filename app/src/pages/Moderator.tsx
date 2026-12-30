
import React from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Navigate } from 'react-router-dom'
import ModeratorDashboard from '@/components/moderator/ModeratorDashboard'

const Moderator = () => {
  const { userRole, loading } = useAuth()

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }

  if (userRole !== 'moderator') {
    return <Navigate to="/moties" replace />
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <ModeratorDashboard />
      </div>
    </div>
  )
}

export default Moderator
