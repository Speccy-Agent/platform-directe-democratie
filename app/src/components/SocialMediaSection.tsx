import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { UserProfile } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/comotie-api/client';
import { toast } from 'sonner';
import { Twitter, Linkedin, MessageCircle, Globe } from 'lucide-react';

interface SocialMediaSectionProps {
  profile: UserProfile;
  isOwnProfile: boolean;
  onProfileUpdate: () => void;
}

const SocialMediaSection: React.FC<SocialMediaSectionProps> = ({
  profile,
  isOwnProfile,
  onProfileUpdate
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [socialData, setSocialData] = useState({
    bluesky_handle: profile.bluesky_handle || '',
    mastodon_handle: profile.mastodon_handle || '',
    twitter_handle: profile.twitter_handle || '',
    linkedin_handle: profile.linkedin_handle || ''
  });
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          bluesky_handle: socialData.bluesky_handle || null,
          mastodon_handle: socialData.mastodon_handle || null,
          twitter_handle: socialData.twitter_handle || null,
          linkedin_handle: socialData.linkedin_handle || null
        })
        .eq('id', profile.id);

      if (error) throw error;

      toast.success('Sociale media links bijgewerkt');
      setIsEditing(false);
      onProfileUpdate();
    } catch (error) {
      toast.error('Fout bij het bijwerken van sociale media links');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const formatHandle = (handle: string, platform: string) => {
    if (!handle) return '';
    
    switch (platform) {
      case 'twitter':
        return handle.startsWith('@') ? handle : `@${handle}`;
      case 'bluesky':
        return handle.includes('.') ? handle : `${handle}.bsky.social`;
      case 'mastodon':
        return handle.startsWith('@') ? handle : `@${handle}`;
      case 'linkedin':
        return handle.startsWith('linkedin.com/in/') ? handle : `linkedin.com/in/${handle}`;
      default:
        return handle;
    }
  };

  const getFullUrl = (handle: string, platform: string) => {
    if (!handle) return '';
    
    switch (platform) {
      case 'twitter':
        const username = handle.replace('@', '');
        return `https://twitter.com/${username}`;
      case 'bluesky':
        const bskyHandle = handle.includes('.') ? handle : `${handle}.bsky.social`;
        return `https://bsky.app/profile/${bskyHandle}`;
      case 'mastodon':
        return handle.startsWith('http') ? handle : `https://mastodon.social/${handle}`;
      case 'linkedin':
        const linkedinPath = handle.startsWith('linkedin.com/in/') ? handle : `linkedin.com/in/${handle}`;
        return `https://${linkedinPath}`;
      default:
        return handle;
    }
  };

  const getSocialIcon = (platform: string) => {
    switch (platform) {
      case 'twitter':
        return <Twitter className="w-4 h-4" />;
      case 'linkedin':
        return <Linkedin className="w-4 h-4" />;
      case 'bluesky':
        return <MessageCircle className="w-4 h-4" />;
      case 'mastodon':
        return <Globe className="w-4 h-4" />;
      default:
        return <Globe className="w-4 h-4" />;
    }
  };

  const socialPlatforms = [
    { key: 'bluesky_handle', label: 'Bluesky', platform: 'bluesky', placeholder: 'gebruikersnaam.bsky.social' },
    { key: 'mastodon_handle', label: 'Mastodon', platform: 'mastodon', placeholder: '@gebruikersnaam@server.com' },
    { key: 'twitter_handle', label: 'X (Twitter)', platform: 'twitter', placeholder: '@gebruikersnaam' },
    { key: 'linkedin_handle', label: 'LinkedIn', platform: 'linkedin', placeholder: 'gebruikersnaam' }
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Sociale Media</CardTitle>
        {isOwnProfile && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Annuleren' : 'Bewerken'}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isEditing ? (
          <div className="space-y-4">
            {socialPlatforms.map(({ key, label, platform, placeholder }) => (
              <div key={key} className="space-y-2">
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  value={socialData[key as keyof typeof socialData]}
                  onChange={(e) => setSocialData({
                    ...socialData,
                    [key]: e.target.value
                  })}
                  placeholder={placeholder}
                />
              </div>
            ))}
            <div className="flex space-x-2">
              <Button onClick={handleSave} disabled={loading}>
                {loading ? 'Opslaan...' : 'Opslaan'}
              </Button>
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Annuleren
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {socialPlatforms.map(({ key, label, platform }) => {
              const handle = profile[key as keyof UserProfile] as string;
              if (!handle) return null;
              
              return (
                <div key={key} className="flex items-center space-x-3">
                  {getSocialIcon(platform)}
                  <span className="font-medium">{label}:</span>
                  <a
                    href={getFullUrl(handle, platform)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-petrol hover:text-petrol2 underline"
                  >
                    {formatHandle(handle, platform)}
                  </a>
                </div>
              );
            })}
            
            {!socialPlatforms.some(({ key }) => profile[key as keyof UserProfile]) && (
              <p className="text-gray-500 text-sm">
                {isOwnProfile ? 'Geen sociale media links toegevoegd.' : 'Geen sociale media links beschikbaar.'}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default SocialMediaSection;
