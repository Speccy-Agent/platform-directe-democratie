
import React, { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import { Upload, X, FileText } from 'lucide-react'

interface FileUploadProps {
  onFileUploaded: (file: { url: string; name: string; size: number }) => void
  onFileRemoved: () => void
  uploadedFile?: { url: string; name: string; size: number } | null
  maxSize?: number
}

export const FileUpload: React.FC<FileUploadProps> = ({
  onFileUploaded,
  onFileRemoved,
  uploadedFile,
  maxSize = 10 * 1024 * 1024 // 10MB default
}) => {
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    if (file.size > maxSize) {
      toast.error(`Bestand is te groot. Maximum grootte is ${maxSize / (1024 * 1024)}MB`)
      return
    }

    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    if (!allowedTypes.includes(file.type)) {
      toast.error('Alleen PDF en DOCX bestanden zijn toegestaan')
      return
    }

    setUploading(true)
    setUploadProgress(0)

    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `${Math.random()}.${fileExt}`
      const filePath = `${fileName}`

      const { data, error } = await supabase.storage
        .from('motion-attachments')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) throw error

      const { data: { publicUrl } } = supabase.storage
        .from('motion-attachments')
        .getPublicUrl(filePath)

      onFileUploaded({
        url: publicUrl,
        name: file.name,
        size: file.size
      })

      toast.success('Bestand succesvol geüpload')
    } catch (error) {
      console.error('Upload error:', error)
      toast.error('Fout bij uploaden van bestand')
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }, [maxSize, onFileUploaded])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    maxFiles: 1,
    disabled: uploading || !!uploadedFile
  })

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  if (uploadedFile) {
    return (
      <div className="border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-white/850" />
            <div>
              <p className="text-sm font-medium">{uploadedFile.name}</p>
              <p className="text-xs text-gray-500">{formatFileSize(uploadedFile.size)}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onFileRemoved}
            className="text-red-600 hover:text-red-700"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
          ${isDragActive ? 'border-petrol bg-surface2' : 'border-gray-300'}
          ${uploading ? 'pointer-events-none opacity-50' : 'hover:border-gray-400'}
        `}
      >
        <input {...getInputProps()} />
        <Upload className="w-8 h-8 text-ink3 mx-auto mb-2" />
        {uploading ? (
          <div className="space-y-2">
            <p className="text-sm text-gray-600">Uploaden...</p>
            <Progress value={uploadProgress} className="w-full" />
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-600 mb-1">
              {isDragActive ? 'Sleep het bestand hier' : 'Sleep een bestand hier of klik om te selecteren'}
            </p>
            <p className="text-xs text-gray-500">PDF of DOCX, max 10MB</p>
          </div>
        )}
      </div>
    </div>
  )
}
