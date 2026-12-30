
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CheckCircle, AlertCircle } from 'lucide-react'

interface ProfileStatusCardProps {
  canCommentOrSubmitMotion: () => boolean;
  canVote: () => boolean;
}

export const ProfileStatusCard: React.FC<ProfileStatusCardProps> = ({
  canCommentOrSubmitMotion,
  canVote
}) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Profile Status</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {canCommentOrSubmitMotion() ? (
              <CheckCircle className="w-4 h-4 text-groen" />
            ) : (
              <AlertCircle className="w-4 h-4 text-ink3" />
            )}
            <span className="text-sm text-ink2">
              {canCommentOrSubmitMotion() ? 'Kan moties indienen' : 'Kan geen moties indienen'}
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            {canVote() ? (
              <CheckCircle className="w-4 h-4 text-groen" />
            ) : (
              <AlertCircle className="w-4 h-4 text-ink3" />
            )}
            <span className="text-sm text-ink2">
              {canVote() ? 'Kan stemmen' : 'Kan niet stemmen'}
            </span>
          </div>
        </div>
        
        {(!canCommentOrSubmitMotion() || !canVote()) && (
          <div className="mt-2 text-xs text-ink3">
            Vul alle vereiste velden in om volledig deel te kunnen nemen
          </div>
        )}
      </CardContent>
    </Card>
  )
}
