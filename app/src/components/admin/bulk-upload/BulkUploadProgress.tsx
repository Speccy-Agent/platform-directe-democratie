import React from 'react'
import { CheckCircle, XCircle } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface UploadResult {
  success: number
  failed: number
  errors: string[]
}

interface BulkUploadProgressProps {
  isUploading: boolean
  uploadProgress: number
  uploadResult: UploadResult | null
}

const BulkUploadProgress: React.FC<BulkUploadProgressProps> = ({ 
  isUploading, 
  uploadProgress, 
  uploadResult 
}) => {
  return (
    <>
      {/* Upload Progress */}
      {isUploading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Uploading...</span>
            <span className="text-sm text-muted-foreground">{Math.round(uploadProgress)}%</span>
          </div>
          <Progress value={uploadProgress} />
        </div>
      )}

      {/* Upload Result */}
      {uploadResult && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-green-600">
              <CheckCircle className="w-5 h-5" />
              <span>{uploadResult.success} succesvol</span>
            </div>
            {uploadResult.failed > 0 && (
              <div className="flex items-center gap-2 text-red-600">
                <XCircle className="w-5 h-5" />
                <span>{uploadResult.failed} gefaald</span>
              </div>
            )}
          </div>

          {uploadResult.errors.length > 0 && (
            <Alert>
              <AlertDescription>
                <div className="space-y-1">
                  <p className="font-medium">Fouten:</p>
                  {uploadResult.errors.map((error, index) => (
                    <p key={index} className="text-sm">{error}</p>
                  ))}
                </div>
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </>
  )
}

export default BulkUploadProgress