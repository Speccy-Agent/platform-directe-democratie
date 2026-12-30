import { useState, useEffect } from 'react'
import { useMunicipalities } from '@/hooks/useMunicipalities'
import { autoFixRow, validateGemeente, validateCategory, validateMotionType, validateStatus } from '@/utils/csvValidation'

interface ParsedRow {
  rowIndex: number
  errors: string[]
  warnings: string[]
  title: string
  author: string
  gemeente: string
  category: string
  type: string
  status: string
  [key: string]: any
}

export const useInteractiveCSVTable = (
  rows: ParsedRow[],
  onRowUpdate: (rowIndex: number, updatedRow: ParsedRow) => void
) => {
  const { municipalities } = useMunicipalities()
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set())
  const [originalRows, setOriginalRows] = useState<ParsedRow[]>([])

  useEffect(() => {
    setOriginalRows([...rows])
  }, [])

  const getRowStatus = (row: ParsedRow) => {
    if (row.errors.length > 0) return 'error'
    if (row.warnings.length > 0) return 'warning'
    return 'valid'
  }

  const updateRowField = (rowIndex: number, field: string, value: string) => {
    const row = rows[rowIndex]
    const updatedRow = { ...row, [field]: value }
    
    // Re-validate the row
    updatedRow.errors = []
    updatedRow.warnings = []
    
    // Validate essential fields
    const essentialFields = ['title', 'gemeente', 'category', 'type']
    const missingEssential = essentialFields.filter(f => !updatedRow[f])
    
    if (missingEssential.length > 0) {
      updatedRow.errors.push(`Ontbrekende essentiële velden: ${missingEssential.join(', ')}`)
    }
    
    // Validate gemeente
    if (updatedRow.gemeente) {
      const gemeenteValidation = validateGemeente(updatedRow.gemeente, municipalities)
      if (!gemeenteValidation.isValid) {
        if (gemeenteValidation.suggestion) {
          updatedRow.errors.push(`Gemeente '${updatedRow.gemeente}' niet gevonden, bedoelde je '${gemeenteValidation.suggestion}'?`)
        } else {
          updatedRow.errors.push(`Gemeente '${updatedRow.gemeente}' is niet geldig`)
        }
      }
    }
    
    // Validate category
    if (updatedRow.category) {
      const categoryValidation = validateCategory(updatedRow.category)
      if (!categoryValidation.isValid) {
        if (categoryValidation.suggestion) {
          updatedRow.errors.push(`Categorie '${updatedRow.category}' niet gevonden, bedoelde je '${categoryValidation.suggestion}'?`)
        } else {
          updatedRow.errors.push(`Categorie '${updatedRow.category}' is niet geldig`)
        }
      }
    }
    
    // Validate type
    if (updatedRow.type) {
      const typeValidation = validateMotionType(updatedRow.type)
      if (!typeValidation.isValid) {
        if (typeValidation.suggestion) {
          updatedRow.errors.push(`Type '${updatedRow.type}' niet gevonden, bedoelde je '${typeValidation.suggestion}'?`)
        } else {
          updatedRow.errors.push(`Type '${updatedRow.type}' is niet geldig`)
        }
      }
    }
    
    // Validate status
    if (updatedRow.status) {
      const statusValidation = validateStatus(updatedRow.status)
      if (!statusValidation.isValid) {
        if (statusValidation.suggestion) {
          updatedRow.errors.push(`Status '${updatedRow.status}' niet gevonden, bedoelde je '${statusValidation.suggestion}'?`)
        } else {
          updatedRow.errors.push(`Status '${updatedRow.status}' is niet geldig`)
        }
      }
    }
    
    // Check recommended fields
    const recommendedFields = ['short_description', 'full_description', 'author', 'status']
    const missingRecommended = recommendedFields.filter(f => !updatedRow[f])
    
    if (missingRecommended.length > 0) {
      updatedRow.warnings.push(`Ontbrekende aanbevolen velden: ${missingRecommended.join(', ')}`)
    }
    
    onRowUpdate(rowIndex, updatedRow)
  }

  const autoFixSingleRow = (rowIndex: number) => {
    console.log('🔧 Auto-fixing row', rowIndex)
    const row = rows[rowIndex]
    console.log('🔧 Original row:', row)
    
    if (!municipalities || municipalities.length === 0) {
      console.error('🔧 No municipalities available for auto-fix')
      return
    }
    
    const fixed = autoFixRow(row, municipalities)
    console.log('🔧 Fixed row:', fixed)
    console.log('🔧 Errors before fix:', row.errors)
    console.log('🔧 Errors after fix:', fixed.errors)
    
    // Force UI update by creating a new object
    const updatedRow = { ...fixed, rowIndex }
    onRowUpdate(rowIndex, updatedRow)
    
    // Provide user feedback
    if (fixed.errors.length < row.errors.length) {
      console.log(`🔧 Successfully reduced errors from ${row.errors.length} to ${fixed.errors.length}`)
    } else {
      console.log(`🔧 No improvements made. Errors remain: ${fixed.errors.length}`)
    }
  }

  const resetRow = (rowIndex: number) => {
    const originalRow = originalRows[rowIndex]
    if (originalRow) {
      onRowUpdate(rowIndex, { ...originalRow })
    }
  }

  const toggleRowSelection = (rowIndex: number) => {
    const newSelection = new Set(selectedRows)
    if (newSelection.has(rowIndex)) {
      newSelection.delete(rowIndex)
    } else {
      newSelection.add(rowIndex)
    }
    setSelectedRows(newSelection)
  }

  const selectAllRows = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(rows.map((_, i) => i)))
    } else {
      setSelectedRows(new Set())
    }
  }

  const bulkFixSelected = (onBulkFix: () => void) => {
    selectedRows.forEach(rowIndex => {
      autoFixSingleRow(rowIndex)
    })
    setSelectedRows(new Set())
  }

  return {
    selectedRows,
    getRowStatus,
    updateRowField,
    autoFixSingleRow,
    resetRow,
    toggleRowSelection,
    selectAllRows,
    bulkFixSelected
  }
}