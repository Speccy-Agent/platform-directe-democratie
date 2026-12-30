
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { User, Save } from 'lucide-react'
import { ImprovedAvatarUpload } from '@/components/ImprovedAvatarUpload'

interface ProfileHeaderProps {
  formData: {
    username: string;
    display_name: string;
    full_name: string;
    profile_slug: string;
    bio: string;
  };
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  userProfile: any;
  userId: string;
  onFieldChange: (field: string, value: any) => void;
  onSaveProfile: () => void;
  onAvatarUpload: (url: string) => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  formData,
  hasUnsavedChanges,
  isSaving,
  userProfile,
  userId,
  onFieldChange,
  onSaveProfile,
  onAvatarUpload
}) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <User className="w-5 h-5" />
            Profiel Informatie
          </CardTitle>
          {hasUnsavedChanges && (
            <Button onClick={onSaveProfile} disabled={isSaving} size="sm">
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Opslaan...' : 'Opslaan'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <ImprovedAvatarUpload
          currentAvatarUrl={userProfile?.avatar_url}
          onAvatarUpdate={onAvatarUpload}
          userId={userId}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="username">Gebruikersnaam</Label>
            <Input
              type="text"
              id="username"
              value={formData.username}
              onChange={(e) => onFieldChange('username', e.target.value)}
              disabled={isSaving}
            />
          </div>
          <div>
            <Label htmlFor="display_name">Weergavenaam</Label>
            <Input
              type="text"
              id="display_name"
              value={formData.display_name}
              onChange={(e) => onFieldChange('display_name', e.target.value)}
              disabled={isSaving}
            />
          </div>
          <div>
            <Label htmlFor="full_name">Volledige naam</Label>
            <Input
              type="text"
              id="full_name"
              value={formData.full_name}
              onChange={(e) => onFieldChange('full_name', e.target.value)}
              disabled={isSaving}
            />
          </div>
          <div>
            <Label htmlFor="profile_slug">Profiel Slug</Label>
            <Input
              type="text"
              id="profile_slug"
              value={formData.profile_slug}
              onChange={(e) => onFieldChange('profile_slug', e.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="bio">Bio</Label>
          <Textarea
            id="bio"
            value={formData.bio}
            onChange={(e) => onFieldChange('bio', e.target.value)}
            disabled={isSaving}
          />
        </div>
      </CardContent>
    </Card>
  )
}
