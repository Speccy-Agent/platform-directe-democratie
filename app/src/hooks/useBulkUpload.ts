import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { useMunicipalities } from '@/hooks/useMunicipalities'
import { autoFixRow, getBulkAutoFixPreview } from '@/utils/csvValidation'
import { parseCSV, parseExcel, ParsedRow, ParseResult } from '@/utils/fileParser'
import { uploadMotionsToDatabase, UploadResult } from '@/utils/motionUpload'

export const useBulkUpload = () => {
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null)
  const { municipalities, loading: municipalitiesLoading } = useMunicipalities()

  const handleFileUpload = useCallback(async (file: File) => {
    // Wait for municipalities to load before processing
    if (municipalitiesLoading) {
      toast.error('Wacht tot gemeenten geladen zijn...')
      return
    }
    
    if (municipalities.length === 0) {
      toast.error('Kon gemeenten niet laden. Probeer opnieuw.')
      return
    }

    // Limit file size to prevent memory issues  
    if (file.size > 10 * 1024 * 1024) { // 10MB limit for Excel files
      toast.error('Bestand is te groot (max 10MB)')
      return
    }
    
    const fileName = file.name.toLowerCase()
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls')
    
    try {
      let result: ParseResult
      
      if (isExcel) {
        result = await parseExcel(file, municipalities)
      } else {
        // Handle CSV
        const text = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = (e) => resolve(e.target?.result as string)
          reader.onerror = () => reject(new Error('Fout bij het lezen van het bestand'))
          reader.readAsText(file)
        })
        
        // Limit number of lines to prevent crashes
        const lines = text.split('\n')
        if (lines.length > 1000) {
          toast.error('CSV heeft te veel rijen (max 1000)')
          return
        }
        
        result = parseCSV(text, municipalities)
      }
      
      setParseResult(result)
      
      const validRows = result.rows.filter(row => row.errors.length === 0)
      const errorRows = result.rows.filter(row => row.errors.length > 0)
      
      toast.success(`${validRows.length} moties geladen voor preview${errorRows.length > 0 ? ` (${errorRows.length} rijen met fouten)` : ''}`)
    } catch (error) {
      console.error('File parsing error:', error)
      toast.error(`Parsing error: ${error instanceof Error ? error.message : 'Onbekende fout'}`)
      setParseResult(null)
    }
  }, [municipalities, municipalitiesLoading])

  const uploadMotions = async () => {
    if (!parseResult) return

    const validRows = parseResult.rows.filter(row => row.errors.length === 0)
    if (validRows.length === 0) {
      toast.error('Geen valide rijen om te uploaden')
      return
    }

    setIsUploading(true)
    setUploadProgress(0)
    
    try {
      const result = await uploadMotionsToDatabase(validRows, setUploadProgress)
      setUploadResult(result)
      
      if (result.success > 0) {
        toast.success(`${result.success} moties succesvol geüpload!`)
      }
      
      if (result.failed > 0) {
        toast.error(`${result.failed} moties konden niet worden geüpload`)
      }
    } catch (error) {
      toast.error('Er ging iets mis tijdens het uploaden')
      console.error('Upload error:', error)
    } finally {
      setIsUploading(false)
    }
  }

  const handleRowUpdate = (rowIndex: number, updatedRow: ParsedRow) => {
    if (!parseResult) return
    
    const newRows = [...parseResult.rows]
    newRows[rowIndex] = updatedRow
    
    setParseResult({
      ...parseResult,
      rows: newRows
    })
  }

  const showBulkFixPreview = () => {
    if (!parseResult) return
    
    const errorRows = parseResult.rows.filter(row => row.errors.length > 0)
    if (errorRows.length === 0) {
      toast.info('Geen rijen met fouten gevonden om te repareren')
      return
    }
    
    const preview = getBulkAutoFixPreview(errorRows, municipalities)
    
    if (preview.totalChanges === 0) {
      toast.info('Geen automatische reparaties mogelijk')
      return
    }
    
    const changesSummary = Object.entries(preview.changesByType)
      .map(([field, count]) => `${field}: ${count}`)
      .join(', ')
    
    const sampleText = preview.sampleChanges
      .map(change => `Rij ${change.rowIndex}: ${change.field} "${change.from}" → "${change.to}"`)
      .join('\n')
    
    const confirmText = `Auto-fix zal ${preview.totalChanges} wijzigingen maken:\n\n${changesSummary}\n\nVoorbeelden:\n${sampleText}\n\nDoorgaan?`
    
    if (confirm(confirmText)) {
      handleBulkFix()
    }
  }

  const handleBulkFix = () => {
    if (!parseResult) return
    
    const originalValidCount = parseResult.rows.filter(row => row.errors.length === 0).length
    
    const fixedRows = parseResult.rows.map(row => {
      if (row.errors.length === 0) return row
      return autoFixRow(row, municipalities)
    })
    
    setParseResult({
      ...parseResult,
      rows: fixedRows
    })
    
    const newValidCount = fixedRows.filter(row => row.errors.length === 0).length
    const fixedCount = newValidCount - originalValidCount
    
    if (fixedCount > 0) {
      toast.success(`${fixedCount} rijen automatisch gerepareerd!`)
    } else {
      toast.info('Geen rijen konden automatisch worden gerepareerd')
    }
  }

  const resetState = () => {
    setParseResult(null)
    setUploadResult(null)
    setUploadProgress(0)
    setIsUploading(false)
  }

  return {
    parseResult,
    isUploading,
    uploadProgress,
    uploadResult,
    handleFileUpload,
    uploadMotions,
    handleRowUpdate,
    showBulkFixPreview,
    resetState
  }
}