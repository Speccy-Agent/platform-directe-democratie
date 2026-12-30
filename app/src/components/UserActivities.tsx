
import React from 'react'
import { Link } from 'react-router-dom'
import { 
  MessageSquare, 
  FileText, 
  ThumbsUp, 
  ThumbsDown,
  User,
  Edit,
  Clock
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useUserActivities } from '@/hooks/useUserActivities'

interface UserActivitiesProps {
  userId?: string
  activities?: Array<{
    id: string
    activity_type: string
    activity_description: string
    created_at: string
    related_motion_id?: string
    related_comment_id?: string
    metadata?: any
  }>
  loading?: boolean
}

const UserActivities = ({ userId, activities: propActivities, loading: propLoading }: UserActivitiesProps) => {
  const { activities: hookActivities, loading: hookLoading } = useUserActivities(userId || '')
  
  // Use prop activities if provided, otherwise use hook activities
  const activities = propActivities || hookActivities
  const loading = propLoading !== undefined ? propLoading : hookLoading

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'motion_created':
        return <FileText className="w-3 h-3" />
      case 'comment_created':
        return <MessageSquare className="w-3 h-3" />
      case 'vote_cast':
        return <ThumbsUp className="w-3 h-3" />
      case 'bio_updated':
        return <Edit className="w-3 h-3" />
      case 'display_name_updated':
        return <User className="w-3 h-3" />
      default:
        return <Clock className="w-3 h-3" />
    }
  }

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'motion_created':
        return 'bg-blue-100 text-ink'
      case 'comment_created':
        return 'bg-green-100 text-green-800'
      case 'vote_cast':
        return 'bg-purple-100 text-purple-800'
      case 'bio_updated':
      case 'display_name_updated':
        return 'bg-orange-100 text-orange-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const formatActivityDescription = (activity: any) => {
    if (activity.related_motion_id) {
      return (
        <Link 
          to={`/motie/${activity.related_motion_id}`}
          className="text-petrol hover:text-petrol2 underline"
        >
          {activity.activity_description}
        </Link>
      )
    }
    return activity.activity_description
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recente Activiteit</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-4">Laden...</p>
        </CardContent>
      </Card>
    )
  }

  if (!activities.length) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recente Activiteit</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            Nog geen activiteit om te tonen.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recente Activiteit</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {activities.map((activity) => (
          <div key={activity.id} className="flex items-start space-x-2 p-2 rounded-lg border bg-card">
            <div className={`p-1.5 rounded-full ${getActivityColor(activity.activity_type)}`}>
              {getActivityIcon(activity.activity_type)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium">
                {formatActivityDescription(activity)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {new Date(activity.created_at).toLocaleDateString('nl-NL', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export default UserActivities
