import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Upload, Camera } from 'lucide-react'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'

interface AvatarUploadProps {
  currentAvatarUrl?: string | null
  onAvatarUpdate: (url: string) => void
  userId: string
  size?: 'sm' | 'md' | 'lg'
}

/** Haalt het opslagpad uit een publieke avatar-URL. */
const avatarStoragePath = (url?: string | null): string | null => {
  if (!url) return null
  const marker = '/storage/avatars/'
  const index = url.indexOf(marker)
  if (index === -1) return null
  const path = url.slice(index + marker.length)
  return path || null
}

export const AvatarUpload: React.FC<AvatarUploadProps> = ({
  currentAvatarUrl,
  onAvatarUpdate,
  userId,
  size = 'md'
}) => {
  const [uploading, setUploading] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-20 w-20',
    lg: 'h-32 w-32'
  }

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Afbeelding is te groot. Maximum 10MB toegestaan.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setPreviewImage(reader.result as string)
    }
    reader.onerror = () => {
      toast.error('Deze afbeelding kon niet worden gelezen.')
    }
    reader.readAsDataURL(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    maxFiles: 1,
    disabled: uploading
  })

  const uploadAvatar = async () => {
    if (!previewImage) {
      toast.error('Kies eerst een afbeelding.')
      return
    }

    setUploading(true)
    try {
      // Base64 -> blob, daarna als webp wegschrijven.
      const response = await fetch(previewImage)
      const blob = await response.blob()

      const fileName = `${userId}/avatar-${Date.now()}.webp`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, blob, { upsert: true })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName)

      // Sla de nieuwe avatar-URL op in het profiel.
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId)

      if (updateError) throw updateError

      onAvatarUpdate(publicUrl)
      toast.success('Profielfoto bijgewerkt!')

      // Oude avatar pas opruimen nadat de nieuwe er staat.
      const oldPath = avatarStoragePath(currentAvatarUrl)
      if (oldPath && oldPath !== fileName && oldPath.startsWith(`${userId}/`)) {
        try {
          await supabase.storage.from('avatars').remove([oldPath])
        } catch (error) {
          console.warn('Oude avatar kon niet worden verwijderd:', error)
        }
      }

      setShowUploadDialog(false)
      setPreviewImage(null)
    } catch (error) {
      console.error('Upload error:', error)
      showErrorToast(error, 'Fout bij uploaden van profielfoto')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <div className="relative">
        <Avatar className={sizeClasses[size]}>
          <AvatarImage src={currentAvatarUrl || ''} />
          <AvatarFallback>
            <Camera className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
        {size !== 'sm' && (
          <Button
            variant="outline"
            size="sm"
            aria-label="Profielfoto uploaden"
            className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full p-0"
            onClick={() => setShowUploadDialog(true)}
          >
            <Upload className="h-3 w-3" />
          </Button>
        )}
      </div>

      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-md text-foreground">
          <DialogHeader>
            <DialogTitle>Profielfoto uploaden</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!previewImage ? (
              <div
                {...getRootProps()}
                className={`
                  border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
                  ${isDragActive ? 'border-primary bg-primary/10' : 'border-border'}
                  ${uploading ? 'pointer-events-none opacity-50' : 'hover:border-primary/60'}
                `}
              >
                <input {...getInputProps()} />
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground mb-1">
                  {isDragActive ? 'Sleep de afbeelding hier' : 'Sleep een afbeelding hier of klik om te selecteren'}
                </p>
                <p className="text-xs text-muted-foreground/80">JPG, PNG of WebP, max 10MB</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-center">
                  <img
                    src={previewImage}
                    alt="Preview"
                    className="w-32 h-32 object-cover rounded-full border-2 border-border"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setPreviewImage(null)}
                    className="flex-1"
                  >
                    Andere foto
                  </Button>
                  <Button
                    onClick={uploadAvatar}
                    disabled={uploading}
                    className="flex-1"
                  >
                    {uploading ? 'Uploaden...' : 'Opslaan'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
