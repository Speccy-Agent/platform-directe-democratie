
import React from 'react'
import { Button } from '@/components/ui/button'
import { useMotionAttachments } from '@/hooks/useMotionAttachments'
import { Download, FileText, ExternalLink, Eye } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'

interface MotieAttachmentsProps {
  motionId: string
}

const MotieAttachments = ({ motionId }: MotieAttachmentsProps) => {
  const { data: attachments, isLoading, error } = useMotionAttachments(motionId)

  console.log('MotieAttachments - motionId:', motionId)
  console.log('MotieAttachments - attachments:', attachments)
  console.log('MotieAttachments - isLoading:', isLoading)
  console.log('MotieAttachments - error:', error)

  if (isLoading) {
    return <Skeleton className="h-16 w-full" />
  }

  if (error) {
    console.error('Error loading attachments:', error)
    return (
      <div className="text-xs text-red-600">
        Fout bij het laden van bijlagen
      </div>
    )
  }

  if (!attachments || attachments.length === 0) {
    return (
      <div className="text-xs text-muted-foreground">
        Geen bijlagen beschikbaar
      </div>
    )
  }

  const handleDownload = (attachment: any) => {
    try {
      const link = document.createElement('a')
      link.href = attachment.file_url
      link.download = attachment.filename
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      toast.success('Download gestart')
    } catch (error) {
      console.error('Error downloading file:', error)
      toast.error('Fout bij downloaden van bestand')
    }
  }

  const handlePreview = (attachment: any) => {
    try {
      const newWindow = window.open(attachment.file_url, '_blank', 'noopener,noreferrer')
      if (!newWindow) {
        toast.error('Pop-up geblokkeerd. Controleer je browser instellingen.')
      } else {
        toast.success('Voorbeeldweergave geopend')
      }
    } catch (error) {
      console.error('Error previewing file:', error)
      toast.error('Fout bij voorbeeldweergave van bestand')
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i]
  }

  return (
    <div>
      <h4 className="font-semibold text-sm mb-2 flex items-center space-x-2">
        <FileText className="w-4 h-4" />
        <span>Bijlagen ({attachments.length})</span>
      </h4>
      <div className="space-y-2">
        {attachments.map((attachment) => (
          <div key={attachment.id} className="flex items-center justify-between p-2 border rounded-md bg-gray-50 dark:bg-surface">
            <div className="flex items-center space-x-2 flex-1 min-w-0">
              <FileText className="w-4 h-4 text-petrol flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">{attachment.filename}</p>
                <p className="text-xs text-muted-foreground">
                  {attachment.file_type} {attachment.file_size && `• ${formatFileSize(attachment.file_size)}`}
                </p>
              </div>
            </div>
            <div className="flex space-x-1 flex-shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePreview(attachment)}
                className="flex items-center space-x-1 h-7 px-2 text-xs"
              >
                <Eye className="w-3 h-3" />
                <span>Voorbeeld</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownload(attachment)}
                className="flex items-center space-x-1 h-7 px-2 text-xs"
              >
                <Download className="w-3 h-3" />
                <span>Download</span>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default MotieAttachments
