import * as XLSX from 'xlsx'
import { validateGemeente, validateCategory, validateMotionType, validateStatus, mapHeaders } from '@/utils/csvValidation'

// Excel date serial number conversion
const convertExcelDate = (serialNumber: number): string => {
  // Excel counts days since January 1, 1900, but has a leap year bug (treats 1900 as leap year)
  // JavaScript Date counts milliseconds since January 1, 1970
  const excelEpoch = new Date(1899, 11, 30) // December 30, 1899 (1 day before Excel's epoch to account for the bug)
  const date = new Date(excelEpoch.getTime() + (serialNumber * 24 * 60 * 60 * 1000))
  
  // Format as YYYY-MM-DD
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  
  return `${year}-${month}-${day}`
}

// Check if a value looks like an Excel date serial number
const isExcelDateSerial = (value: string): boolean => {
  const num = parseFloat(value)
  // Excel date serials are typically between ~36500 (year 2000) and ~50000 (year 2037)
  return !isNaN(num) && num >= 25569 && num <= 65535 && num.toString() === value
}

// Convert date values appropriately
const convertDateValue = (value: string, fieldName: string): string => {
  if (!value || value.trim() === '') return value
  
  // Check if this is a date field
  const isDateField = ['deadline_date', 'submission_date'].includes(fieldName)
  
  if (isDateField && isExcelDateSerial(value)) {
    try {
      const convertedDate = convertExcelDate(parseFloat(value))
      console.log(`📅 Converted Excel date serial ${value} to ${convertedDate} for field ${fieldName}`)
      return convertedDate
    } catch (error) {
      console.warn(`⚠️ Failed to convert Excel date serial ${value} for field ${fieldName}:`, error)
      return value
    }
  }
  
  return value
}

export interface CSVRow {
  title: string
  short_description: string
  full_description: string
  author: string
  gemeente: string
  category: string
  type: string
  status: string
  submitter_name?: string
  council_member_name?: string
  party_name?: string
  video_url?: string
  deadline_date?: string
  submission_date?: string
  required_signatures?: number
}

export interface ParsedRow extends CSVRow {
  rowIndex: number
  errors: string[]
  warnings: string[]
}

export interface ParseResult {
  rows: ParsedRow[]
  headers: string[]
  totalRows: number
  errors: string[]
  headerMapping?: Record<string, string>
}

const parseCSVLine = (line: string): string[] => {
  const values = []
  let current = ''
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  
  values.push(current.trim())
  return values
}

const validateRow = (row: any, municipalities: any[]): { errors: string[], warnings: string[] } => {
  const rowErrors: string[] = []
  const rowWarnings: string[] = []

  // Essential fields validation
  const essentialFields = ['title', 'gemeente', 'category', 'type']
  const missingEssential = essentialFields.filter(field => !row[field])
  
  if (missingEssential.length > 0) {
    rowErrors.push(`Ontbrekende essentiële velden: ${missingEssential.join(', ')}`)
  }
  
  // Only validate if we have municipalities loaded to prevent crashes
  if (municipalities && municipalities.length > 0) {
    // Validate gemeente
    if (row.gemeente) {
      const gemeenteValidation = validateGemeente(row.gemeente, municipalities)
      if (!gemeenteValidation.isValid) {
        if (gemeenteValidation.suggestion) {
          rowErrors.push(`Gemeente '${row.gemeente}' niet gevonden, bedoelde je '${gemeenteValidation.suggestion}'?`)
        } else {
          rowErrors.push(`Gemeente '${row.gemeente}' is niet geldig`)
        }
      }
    }
    
    // Validate category
    if (row.category) {
      const categoryValidation = validateCategory(row.category)
      if (!categoryValidation.isValid) {
        if (categoryValidation.suggestion) {
          rowErrors.push(`Categorie '${row.category}' niet gevonden, bedoelde je '${categoryValidation.suggestion}'?`)
        } else {
          rowErrors.push(`Categorie '${row.category}' is niet geldig`)
        }
      }
    }
    
    // Validate type
    if (row.type) {
      const typeValidation = validateMotionType(row.type)
      if (!typeValidation.isValid) {
        if (typeValidation.suggestion) {
          rowErrors.push(`Type '${row.type}' niet gevonden, bedoelde je '${typeValidation.suggestion}'?`)
        } else {
          rowErrors.push(`Type '${row.type}' is niet geldig`)
        }
      }
    }
    
    // Validate status
    if (row.status) {
      const statusValidation = validateStatus(row.status)
      if (!statusValidation.isValid) {
        if (statusValidation.suggestion) {
          rowErrors.push(`Status '${row.status}' niet gevonden, bedoelde je '${statusValidation.suggestion}'?`)
        } else {
          rowErrors.push(`Status '${row.status}' is niet geldig`)
        }
      }
    }
  }
  
  const recommendedFields = ['short_description', 'full_description', 'author', 'status']
  const missingRecommended = recommendedFields.filter(field => !row[field])
  
  if (missingRecommended.length > 0) {
    rowWarnings.push(`Ontbrekende aanbevolen velden: ${missingRecommended.join(', ')}`)
  }

  return { errors: rowErrors, warnings: rowWarnings }
}

const setRowDefaults = (row: any) => {
  if (row.short_description === null || row.short_description === undefined) row.short_description = 'Geen korte beschrijving'
  if (row.full_description === null || row.full_description === undefined) row.full_description = 'Geen uitgebreide beschrijving'
  if (row.author === null || row.author === undefined) row.author = 'Onbekende auteur'
  if (row.status === null || row.status === undefined) row.status = 'Onbekend'
}

export const parseCSV = (text: string, municipalities: any[]): ParseResult => {
  const lines = text.split('\n').filter(line => line.trim())
  if (lines.length < 2) throw new Error('CSV moet minimaal een header en één data rij hebben')
  
  const rawHeaders = parseCSVLine(lines[0]).map(h => h.trim())
  const headerMapping = mapHeaders(rawHeaders)
  
  const rows: ParsedRow[] = []
  
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i])
    
    if (values.length < rawHeaders.length) {
      const rowErrors = [`Onvoldoende kolommen (${values.length} van ${rawHeaders.length})`]
      const row: ParsedRow = { 
        rowIndex: i - 1, 
        errors: rowErrors, 
        warnings: [],
        title: '', short_description: '', full_description: '', author: '', gemeente: '', category: '', type: '', status: ''
      }
      rows.push(row)
      continue
    }
    
    const row: any = { rowIndex: i - 1, errors: [], warnings: [] }
    
    // Map values using the original headers and their mappings
    rawHeaders.forEach((originalHeader, index) => {
      const mappedField = headerMapping[originalHeader]
      const value = values[index] ? values[index].trim() : ''
      
      console.log(`🔍 Processing field "${originalHeader}" -> "${mappedField}" with value: "${value}"`)
      
      if (mappedField) {
        if (mappedField === 'required_signatures') {
          row[mappedField] = value ? parseInt(value) : undefined
        } else {
          // Convert date values if needed
          const processedValue = convertDateValue(value, mappedField)
          // Only convert to undefined if value is empty string AND it's a non-essential field
          // For essential fields like status, keep empty strings if they were explicitly set
          row[mappedField] = processedValue === '' ? (mappedField === 'status' ? processedValue : undefined) : processedValue
        }
      } else {
        // For unmapped headers, use the normalized header name
        const fallbackField = originalHeader.toLowerCase().replace(/\s+/g, '_')
        row[fallbackField] = value === '' ? undefined : value
      }
    })
    
    const validation = validateRow(row, municipalities)
    row.errors = validation.errors
    row.warnings = validation.warnings
    
    setRowDefaults(row)
    rows.push(row)
  }
  
  return {
    rows,
    headers: rawHeaders,
    totalRows: lines.length - 1,
    errors: [],
    headerMapping
  }
}

export const parseExcel = (file: File, municipalities: any[]): Promise<ParseResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        
        // Use first sheet
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        
        // Convert to JSON with header row
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 })
        
        if (jsonData.length < 2) {
          throw new Error('Excel bestand moet minimaal een header en één data rij hebben')
        }
        
        const rawHeaders = (jsonData[0] as string[]).map(h => String(h || '').trim())
        const headerMapping = mapHeaders(rawHeaders)
        
        const rows: ParsedRow[] = []
        
        for (let i = 1; i < jsonData.length; i++) {
          const values = jsonData[i] as any[]
          
          // Skip completely empty rows
          if (!values || values.every(v => !v || String(v).trim() === '')) {
            continue
          }
          
          const row: any = { rowIndex: i - 1, errors: [], warnings: [] }
          
          // Map values using the original headers and their mappings
          rawHeaders.forEach((originalHeader, index) => {
            const mappedField = headerMapping[originalHeader]
            const value = values[index] ? String(values[index]).trim() : ''
            
            console.log(`🔍 Excel processing field "${originalHeader}" -> "${mappedField}" with value: "${value}"`)
            
            if (mappedField) {
              if (mappedField === 'required_signatures') {
                row[mappedField] = value ? parseInt(value) : undefined
              } else {
                // Convert date values if needed
                const processedValue = convertDateValue(value, mappedField)
                // Only convert to undefined if value is empty string AND it's a non-essential field
                // For essential fields like status, keep empty strings if they were explicitly set
                row[mappedField] = processedValue === '' ? (mappedField === 'status' ? processedValue : undefined) : processedValue
              }
            } else {
              // For unmapped headers, use the normalized header name
              const fallbackField = originalHeader.toLowerCase().replace(/\s+/g, '_')
              row[fallbackField] = value === '' ? undefined : value
            }
          })
          
          const validation = validateRow(row, municipalities)
          row.errors = validation.errors
          row.warnings = validation.warnings
          
          setRowDefaults(row)
          rows.push(row)
        }
        
        resolve({
          rows,
          headers: rawHeaders,
          totalRows: jsonData.length - 1,
          errors: [],
          headerMapping
        })
      } catch (error) {
        reject(error)
      }
    }
    reader.onerror = () => reject(new Error('Fout bij het lezen van het Excel bestand'))
    reader.readAsArrayBuffer(file)
  })
}