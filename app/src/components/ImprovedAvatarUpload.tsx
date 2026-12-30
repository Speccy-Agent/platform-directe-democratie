import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Upload, Camera } from 'lucide-react'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'
import { ImageCropper } from './ImageCropper'

interface ImprovedAvatarUploadProps {
  currentAvatarUrl?: string | null
  onAvatarUpdate: (url: string) => void
  userId: string
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Haalt het opslagpad uit een publieke avatar-URL.
 * Bijvoorbeeld "/api/storage/avatars/<userId>/avatar-123.webp" ->
 * "<userId>/avatar-123.webp". Alleen bruikbaar voor onze eigen API-URLs.
 */
const avatarStoragePath = (url?: string | null): string | null => {
  if (!url) return null
  const marker = '/storage/avatars/'
  const index = url.indexOf(marker)
  if (index === -1) return null
  const path = url.slice(index + marker.length)
  return path || null
}

export const ImprovedAvatarUpload: React.FC<ImprovedAvatarUploadProps> = ({
  currentAvatarUrl,
  onAvatarUpdate,
  userId,
  size = 'md'
}) => {
  const [uploading, setUploading] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [showCropper, setShowCropper] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)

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
      setSelectedImage(reader.result as string)
      setShowUploadDialog(false)
      setShowCropper(true)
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

  const uploadAvatar = async (croppedFile: File) => {
    setUploading(true)
    try {
      // De bijsnijder levert al een 400x400-webp; geen tweede keer
      // verkleinen, want dat maakt de foto alleen maar onscherper.
      const fileName = `${userId}/avatar-${Date.now()}.webp`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, croppedFile, { upsert: true })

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
      toast.success('Profielfoto succesvol bijgewerkt!')

      // Oude avatar pas opruimen nadat de nieuwe er staat.
      const oldPath = avatarStoragePath(currentAvatarUrl)
      if (oldPath && oldPath !== fileName && oldPath.startsWith(`${userId}/`)) {
        try {
          await supabase.storage.from('avatars').remove([oldPath])
        } catch (error) {
          console.warn('Oude avatar kon niet worden verwijderd:', error)
        }
      }

      setShowCropper(false)
      setSelectedImage(null)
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
              <p className="text-xs text-muted-foreground/80 mt-1">
                Wordt bijgesneden en geschaald naar 400x400
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {selectedImage && (
        <ImageCropper
          imageSrc={selectedImage}
          isOpen={showCropper}
          onCropComplete={uploadAvatar}
          onCancel={() => {
            setShowCropper(false)
            setSelectedImage(null)
          }}
        />
      )}
    </>
  )
}
