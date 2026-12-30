import { POLICY_FIELDS } from '@/constants/policyFields'
import {
  APP_MOTION_TYPES,
  ARCHIVE_MOTION_STATUSES,
  ARCHIVE_MOTION_TYPES,
} from '@/constants/motionFilters'

// De types die de database kent: het archief schrijft "Motie" en
// "Amendement", het platform zelf schrijft "burgermotie", "raadsmotie" en
// "burgerinitiatief". Allemaal geldig in een bulk-upload.
export const MOTION_TYPES = [
  ...ARCHIVE_MOTION_TYPES,
  ...APP_MOTION_TYPES,
] as const
export type MotionType = typeof MOTION_TYPES[number]

// Enhanced header mapping function with better debugging
export const mapHeaders = (headers: string[]): Record<string, string> => {
  const headerMap: Record<string, string> = {}
  
  const mappings: Record<string, string[]> = {
    'title': ['title', 'titel', 'naam', 'onderwerp', 'motie titel', 'motie_titel'],
    'short_description': ['short_description', 'korte_beschrijving', 'korte beschrijving', 'samenvatting', 'korte omschrijving', 'korte_omschrijving'],
    'full_description': ['full_description', 'volledige_beschrijving', 'volledige beschrijving', 'beschrijving', 'inhoud', 'volledige omschrijving', 'lange beschrijving'],
    'author': ['author', 'auteur', 'indiener', 'naam_indiener', 'auteur naam'],
    'gemeente': ['gemeente', 'stad', 'city', 'municipality', 'locatie'],
    'category': ['category', 'categorie', 'beleidsveld', 'thema', 'onderwerp'],
    'type': ['type', 'soort', 'motie_type', 'motie type', 'type motie', 'categorie type'],
    'status': ['status', 'staat', 'toestand', 'huidige status', 'motie status', 'besluit', 'uitkomst', 'resultaat'],
    'submitter_name': ['submitter_name', 'indiener_naam', 'indiener naam', 'indiener'],
    'council_member_name': ['council_member_name', 'raadslid_naam', 'raadslid naam'],
    'party_name': ['party_name', 'partij_naam', 'partij naam', 'fractie', 'naam van de partij'],
    'video_url': ['video_url', 'video', 'link', 'video link', 'youtube of vimeo url'],
    'deadline_date': ['deadline_date', 'deadline', 'einddatum', 'eind_datum', 'deadline datum'],
    'submission_date': ['submission_date', 'indiendatum', 'indien_datum', 'datum', 'aanmaakdatum', 'datum van indienen/wanneer ingediend'],
    'required_signatures': ['required_signatures', 'benodigde_handtekeningen', 'handtekeningen', 'vereiste handtekeningen', 'aantal benodigde handtekeningen']
  }
  
  console.log('🔍 Original headers received:', headers)
  
  headers.forEach((header, index) => {
    const normalizedHeader = header.toLowerCase().trim()
    console.log(`📋 Processing header ${index}: "${header}" -> normalized: "${normalizedHeader}"`)
    
    let mapped = false
    for (const [targetField, variations] of Object.entries(mappings)) {
      if (variations.some(variation => variation === normalizedHeader)) {
        headerMap[header] = targetField
        console.log(`✅ Mapped "${header}" to "${targetField}"`)
        mapped = true
        break
      }
    }
    
    // If no mapping found, use original header but normalize it
    if (!mapped) {
      const fallbackField = normalizedHeader.replace(/\s+/g, '_')
      headerMap[header] = fallbackField
      console.log(`⚠️ No mapping found for "${header}", using fallback: "${fallbackField}"`)
    }
  })
  
  console.log('📋 Final header mapping:', headerMap)
  return headerMap
}

// Enhanced fuzzy matching function with better logging and relaxed matching
export const fuzzyMatch = (input: string, options: readonly string[]): string | null => {
  if (!input) {
    console.log('🔍 Fuzzy match: empty input')
    return null
  }
  
  const normalizedInput = input.toLowerCase().trim()
  console.log(`🔍 Fuzzy matching "${input}" (normalized: "${normalizedInput}") against ${options.length} options`)
  
  // Exact match first (case insensitive)
  const exactMatch = options.find(option => option.toLowerCase() === normalizedInput)
  if (exactMatch) {
    console.log(`✅ Exact match found: "${exactMatch}"`)
    return exactMatch
  }
  
  // Relaxed partial matching - more flexible
  const partialMatch = options.find(option => {
    const optionLower = option.toLowerCase()
    return optionLower.includes(normalizedInput) || 
           normalizedInput.includes(optionLower) ||
           // Check for substring matches
           optionLower.split(/[\s&,\-_]+/).some(part => 
             part.length > 2 && (normalizedInput.includes(part) || part.includes(normalizedInput))
           )
  })
  if (partialMatch) {
    console.log(`✅ Partial match found: "${partialMatch}"`)
    return partialMatch
  }
  
  // Keyword matching for policy fields
  if (options === POLICY_FIELDS) {
    const keywordMatches: Record<string, string> = {
      'milieu': 'Milieu, Klimaat & Duurzaamheid',
      'klimaat': 'Milieu, Klimaat & Duurzaamheid',
      'duurzaam': 'Milieu, Klimaat & Duurzaamheid',
      'verkeer': 'Verkeer & Vervoer',
      'vervoer': 'Verkeer & Vervoer',
      'transport': 'Verkeer & Vervoer',
      'wonen': 'Ruimtelijke ordening & Wonen',
      'ruimtelijk': 'Ruimtelijke ordening & Wonen',
      'bouw': 'Ruimtelijke ordening & Wonen',
      'economie': 'Economie & Ondernemerschap',
      'bedrijf': 'Economie & Ondernemerschap',
      'ondernemer': 'Economie & Ondernemerschap',
      'werk': 'Werk & Inkomen',
      'baan': 'Werk & Inkomen',
      'inkomen': 'Werk & Inkomen',
      'onderwijs': 'Onderwijs & Jeugd',
      'school': 'Onderwijs & Jeugd',
      'educatie': 'Onderwijs & Jeugd',
      'jeugd': 'Onderwijs & Jeugd',
      'zorg': 'Zorg, Wmo & Welzijn',
      'welzijn': 'Zorg, Wmo & Welzijn',
      'gezondheid': 'Zorg, Wmo & Welzijn',
      'sport': 'Sport & Recreatie',
      'recreatie': 'Sport & Recreatie',
      'spel': 'Sport & Recreatie',
      'cultuur': 'Cultuur, Erfgoed & Evenementen',
      'kunst': 'Cultuur, Erfgoed & Evenementen',
      'evenement': 'Cultuur, Erfgoed & Evenementen',
      'veiligheid': 'Veiligheid & Handhaving',
      'politie': 'Veiligheid & Handhaving',
      'criminaliteit': 'Veiligheid & Handhaving',
      'groen': 'Openbare Ruimte & Groenbeheer',
      'park': 'Openbare Ruimte & Groenbeheer',
      'natuur': 'Openbare Ruimte & Groenbeheer',
      'afval': 'Afval & Reiniging',
      'reiniging': 'Afval & Reiniging',
      'vuil': 'Afval & Reiniging',
      'energie': 'Energie & Waterbeheer',
      'water': 'Energie & Waterbeheer',
      'digitaal': 'Digitalisering & Innovatie',
      'technologie': 'Digitalisering & Innovatie',
      'innovatie': 'Digitalisering & Innovatie',
      'financiën': 'Financiën & Begroting',
      'budget': 'Financiën & Begroting',
      'geld': 'Financiën & Begroting',
      'participatie': 'Participatie & Burgerzaken',
      'burger': 'Participatie & Burgerzaken',
      'inspraak': 'Participatie & Burgerzaken',
      'diversiteit': 'Inclusie & Diversiteit',
      'inclusie': 'Inclusie & Diversiteit',
      'discriminatie': 'Inclusie & Diversiteit',
      'toerisme': 'Toerisme & Stadspromotie',
      'promotie': 'Toerisme & Stadspromotie',
      'marketing': 'Toerisme & Stadspromotie'
    }
    
    for (const [keyword, match] of Object.entries(keywordMatches)) {
      if (normalizedInput.includes(keyword)) {
        console.log(`✅ Keyword match found: "${keyword}" -> "${match}"`)
        return match
      }
    }
  }
  
  console.log(`❌ No match found for "${input}"`)
  return null
}

// Validate gemeente against municipality list
export const validateGemeente = (gemeente: string, municipalities: Array<{name: string}>): { isValid: boolean; suggestion?: string } => {
  if (!gemeente) return { isValid: false }
  
  const municipalityNames = municipalities.map(m => m.name)
  const suggestion = fuzzyMatch(gemeente, municipalityNames)
  
  if (suggestion && suggestion !== gemeente) {
    return { isValid: false, suggestion }
  }
  
  return { isValid: !!suggestion }
}

// Validate category against policy fields
export const validateCategory = (category: string): { isValid: boolean; suggestion?: string } => {
  if (!category) return { isValid: false }
  
  const suggestion = fuzzyMatch(category, POLICY_FIELDS)
  
  if (suggestion && suggestion !== category) {
    return { isValid: false, suggestion }
  }
  
  return { isValid: !!suggestion }
}

// Validate motion type with enhanced matching
export const validateMotionType = (type: string): { isValid: boolean; suggestion?: string } => {
  if (!type) return { isValid: false }
  
  const normalizedType = type.toLowerCase().trim()
  console.log(`🔍 Validating motion type: "${type}" (normalized: "${normalizedType}")`)
  
  // Direct mapping for common variations
  const typeMapping: Record<string, string> = {
    'burgerinitiatief': 'burgerinitiatief',
    'burgermotie': 'burgermotie',
    'raadsmotie': 'raadsmotie',
    'raads': 'raadsmotie',
    'raad': 'raadsmotie',
    'amendement': 'Amendement',
    'motie': 'burgermotie', // default to burgermotie
    'burger': 'burgermotie'
  }
  
  // Check for direct mapping first
  for (const [key, value] of Object.entries(typeMapping)) {
    if (normalizedType.includes(key)) {
      console.log(`✅ Type mapping found: "${type}" -> "${value}"`)
      return { isValid: true, suggestion: type !== value ? value : undefined }
    }
  }
  
  const suggestion = fuzzyMatch(type, MOTION_TYPES)
  
  if (suggestion && suggestion !== type) {
    return { isValid: false, suggestion }
  }
  
  return { isValid: !!suggestion }
}

// Get auto-fix preview for a row
export const getAutoFixPreview = (row: any, municipalities: Array<{name: string}>): {
  changes: Array<{field: string, from: string, to: string}>,
  fixedRow: any
} => {
  const changes: Array<{field: string, from: string, to: string}> = []
  const fixed = { ...row, errors: [], warnings: [] }
  
  // Fix gemeente
  if (row.gemeente) {
    const gemeenteValidation = validateGemeente(row.gemeente, municipalities)
    if (gemeenteValidation.suggestion && gemeenteValidation.suggestion !== row.gemeente) {
      changes.push({
        field: 'gemeente',
        from: row.gemeente,
        to: gemeenteValidation.suggestion
      })
      fixed.gemeente = gemeenteValidation.suggestion
    }
  }
  
  // Fix category
  if (row.category) {
    const categoryValidation = validateCategory(row.category)
    if (categoryValidation.suggestion && categoryValidation.suggestion !== row.category) {
      changes.push({
        field: 'category',
        from: row.category,
        to: categoryValidation.suggestion
      })
      fixed.category = categoryValidation.suggestion
    }
  }
  
  // Fix type
  if (row.type) {
    const typeValidation = validateMotionType(row.type)
    if (typeValidation.suggestion && typeValidation.suggestion !== row.type) {
      changes.push({
        field: 'type',
        from: row.type,
        to: typeValidation.suggestion
      })
      fixed.type = typeValidation.suggestion
    }
  }
  
  // Fix status
  if (row.status) {
    const statusValidation = validateStatus(row.status)
    if (statusValidation.suggestion && statusValidation.suggestion !== row.status) {
      changes.push({
        field: 'status',
        from: row.status,
        to: statusValidation.suggestion
      })
      fixed.status = statusValidation.suggestion
    }
  }
  
  return { changes, fixedRow: fixed }
}

// Auto-fix a row with suggested corrections
export const autoFixRow = (row: any, municipalities: Array<{name: string}>): any => {
  const { fixedRow } = getAutoFixPreview(row, municipalities)
  const fixed = { ...fixedRow }
  
  // Re-validate after fixes
  const essentialFields = ['title', 'gemeente', 'category', 'type']
  const missingEssential = essentialFields.filter(field => !fixed[field])
  
  if (missingEssential.length > 0) {
    fixed.errors.push(`Ontbrekende essentiële velden: ${missingEssential.join(', ')}`)
  }
  
  // Re-validate fields
  if (fixed.gemeente && !validateGemeente(fixed.gemeente, municipalities).isValid) {
    fixed.errors.push(`Gemeente '${fixed.gemeente}' is niet geldig`)
  }
  
  if (fixed.category && !validateCategory(fixed.category).isValid) {
    fixed.errors.push(`Categorie '${fixed.category}' is niet geldig`)
  }
  
  if (fixed.type && !validateMotionType(fixed.type).isValid) {
    fixed.errors.push(`Type '${fixed.type}' is niet geldig`)
  }
  
  if (fixed.status && !validateStatus(fixed.status).isValid) {
    fixed.errors.push(`Status '${fixed.status}' is niet geldig`)
  }
  
  // Check recommended fields
  const recommendedFields = ['short_description', 'full_description', 'author', 'status']
  const missingRecommended = recommendedFields.filter(field => !fixed[field])
  
  if (missingRecommended.length > 0) {
    fixed.warnings.push(`Ontbrekende aanbevolen velden: ${missingRecommended.join(', ')}`)
  }
  
  return fixed
}

// Get bulk auto-fix preview for all rows
export const getBulkAutoFixPreview = (rows: any[], municipalities: Array<{name: string}>): {
  totalChanges: number,
  changesByType: Record<string, number>,
  sampleChanges: Array<{rowIndex: number, field: string, from: string, to: string}>
} => {
  let totalChanges = 0
  const changesByType: Record<string, number> = {}
  const sampleChanges: Array<{rowIndex: number, field: string, from: string, to: string}> = []
  
  rows.forEach((row, index) => {
    if (row.errors.length === 0) return
    
    const { changes } = getAutoFixPreview(row, municipalities)
    totalChanges += changes.length
    
    changes.forEach(change => {
      changesByType[change.field] = (changesByType[change.field] || 0) + 1
      
      // Keep first 10 changes as samples
      if (sampleChanges.length < 10) {
        sampleChanges.push({
          rowIndex: index + 1,
          ...change
        })
      }
    })
  })
  
  return { totalChanges, changesByType, sampleChanges }
}

// Valid status options for different contexts. De spelling volgt het
// archief, zodat een geïmporteerde regel op dezelfde waarde staat als
// de moties die al in de database zitten.
export const ADMIN_STATUS_OPTIONS = ARCHIVE_MOTION_STATUSES.filter(
  (s) => s !== 'Onbekend',
) as readonly string[]
export const ALL_STATUS_OPTIONS = ARCHIVE_MOTION_STATUSES as readonly string[]

// Enhanced status validation with better matching
export const validateStatus = (status: string): { isValid: boolean; suggestion?: string } => {
  if (!status) return { isValid: false }
  
  const normalizedStatus = status.toLowerCase().trim()
  console.log(`🔍 Validating status: "${status}" (normalized: "${normalizedStatus}")`)
  
  // Direct mapping for common variations. De suggestie gebruikt de
  // spelling van het archief: "Aangenomen", niet "aangenomen".
  const statusMapping: Record<string, string> = {
    'aangenomen': 'Aangenomen',
    'accepted': 'Aangenomen',
    'goedgekeurd': 'Aangenomen',
    'approved': 'Aangenomen',
    'verworpen': 'Verworpen',
    'rejected': 'Verworpen',
    'afgekeurd': 'Verworpen',
    'denied': 'Verworpen',
    'ingetrokken': 'Ingetrokken',
    'withdrawn': 'Ingetrokken',
    'teruggetrokken': 'Ingetrokken',
    'niet in stemming gebracht': 'Niet in stemming gebracht',
    'niet in stemming': 'Niet in stemming gebracht',
    'not voted on': 'Niet in stemming gebracht',
    'onbekend': 'Onbekend',
    'unknown': 'Onbekend',
    'pending': 'Onbekend',
    'in behandeling': 'Onbekend'
  }
  
  // Check for direct mapping first
  for (const [key, value] of Object.entries(statusMapping)) {
    if (normalizedStatus.includes(key)) {
      console.log(`✅ Status mapping found: "${status}" -> "${value}"`)
      return { isValid: true, suggestion: status !== value ? value : undefined }
    }
  }
  
  const suggestion = fuzzyMatch(status, ALL_STATUS_OPTIONS)
  
  if (suggestion && suggestion !== status) {
    return { isValid: false, suggestion }
  }
  
  return { isValid: !!suggestion }
}

export type AdminStatus = typeof ADMIN_STATUS_OPTIONS[number]
export type AllStatus = typeof ALL_STATUS_OPTIONS[number]