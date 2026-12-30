import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Upload } from 'lucide-react'
import { useBulkUpload } from '@/hooks/useBulkUpload'
import CSVParseResult from './bulk-upload/CSVParseResult'
import InteractiveCSVTable from './bulk-upload/InteractiveCSVTable'
import BulkUploadProgress from './bulk-upload/BulkUploadProgress'
import FileUploadArea from './bulk-upload/FileUploadArea'
import TemplateDownloadSection from './bulk-upload/TemplateDownloadSection'
import EnhancedCSVDebugPreview from './bulk-upload/EnhancedCSVDebugPreview'
import CSVErrorBoundary from './bulk-upload/CSVErrorBoundary'

const BulkUploadDialog = ({ onUploadComplete }: { onUploadComplete: () => void }) => {
  const [isOpen, setIsOpen] = useState(false)
  const {
    parseResult,
    isUploading,
    uploadProgress,
    uploadResult,
    handleFileUpload,
    uploadMotions,
    handleRowUpdate,
    showBulkFixPreview,
    resetState
  } = useBulkUpload()

  const handleDialogChange = (open: boolean) => {
    setIsOpen(open)
    if (!open) resetState()
  }

  const handleUploadComplete = () => {
    onUploadComplete()
  }

  const validRows = parseResult?.rows.filter(row => row.errors.length === 0) || []
  const errorRows = parseResult?.rows.filter(row => row.errors.length > 0) || []
  const warningRows = parseResult?.rows.filter(row => row.warnings.length > 0) || []

  const getUniqueErrors = (errorRows: any[]) => {
    const errorMap = new Map<string, { count: number; examples: string[] }>()
    
    errorRows.forEach((row, index) => {
      row.errors.forEach((error: string) => {
        if (!errorMap.has(error)) {
          errorMap.set(error, { count: 0, examples: [] })
        }
        const errorData = errorMap.get(error)!
        errorData.count++
        if (errorData.examples.length < 3) {
          errorData.examples.push(`Rij ${index + 1}`)
        }
      })
    })
    
    return Array.from(errorMap.entries()).map(([error, data]) => ({
      error,
      count: data.count,
      examples: data.examples
    }))
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="w-4 h-4 mr-2" />
          Bulk Upload
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[95vw] max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Upload Moties via CSV of Excel</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <TemplateDownloadSection />
          <FileUploadArea onFileUpload={handleFileUpload} />

          {parseResult && <CSVParseResult validRows={validRows} errorRows={errorRows} warningRows={warningRows} />}
          
          <CSVErrorBoundary onRetry={resetState}>
            {parseResult && parseResult.headers && (
              <EnhancedCSVDebugPreview 
                headers={parseResult.headers}
                sampleRows={parseResult.rows.slice(0, 100)} 
                mappingResult={parseResult.headerMapping || {}}
                errorStats={{
                  totalRows: parseResult.totalRows,
                  validRows: validRows.length,
                  errorRows: errorRows.length,
                  warningRows: warningRows.length,
                  uniqueErrors: getUniqueErrors(errorRows)
                }}
                onMappingChange={(originalHeader, newMapping) => {
                  if (parseResult.headerMapping) {
                    parseResult.headerMapping[originalHeader] = newMapping
                  }
                }}
                onBulkFix={showBulkFixPreview}
              />
            )}
          </CSVErrorBoundary>
          
          {parseResult && parseResult.rows.length > 0 && (
            <CSVErrorBoundary onRetry={resetState}>
              <InteractiveCSVTable 
                rows={parseResult.rows.slice(0, 50)} 
                onRowUpdate={handleRowUpdate}
                onBulkFix={showBulkFixPreview}
              />
            </CSVErrorBoundary>
          )}
          
          <BulkUploadProgress isUploading={isUploading} uploadProgress={uploadProgress} uploadResult={uploadResult} />

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsOpen(false)}>Annuleren</Button>
            {validRows.length > 0 && !uploadResult && (
              <Button onClick={() => { uploadMotions(); handleUploadComplete(); }} disabled={isUploading}>
                {isUploading ? 'Uploading...' : `Upload ${validRows.length} Valide Moties`}
              </Button>
            )}
            {uploadResult && <Button onClick={resetState}>Nieuwe Upload</Button>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default BulkUploadDialog