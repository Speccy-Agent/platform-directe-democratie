import { supabase } from '@/integrations/comotie-api/client'
import { generateSlug } from '@/lib/supabase'
import { ParsedRow } from './fileParser'

export interface UploadResult {
  success: number
  failed: number
  errors: string[]
}

export const uploadMotionsToDatabase = async (
  validRows: ParsedRow[],
  onProgress: (progress: number) => void
): Promise<UploadResult> => {
  const result: UploadResult = { success: 0, failed: 0, errors: [] }
  const batchSize = 10
  const batches = []
  
  for (let i = 0; i < validRows.length; i += batchSize) {
    batches.push(validRows.slice(i, i + batchSize))
  }

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex]
    
    try {
      const motionsToInsert = batch.map(row => ({
        title: row.title,
        short_description: row.short_description,
        full_description: row.full_description,
        author: row.author,
        gemeente: row.gemeente,
        category: row.category,
        type: row.type,
        status: row.status,
        days_remaining: 30,
        submitter_name: row.submitter_name || row.author,
        council_member_name: row.council_member_name || null,
        party_name: row.party_name || null,
        video_url: row.video_url || null,
        deadline_date: row.deadline_date || null,
        submission_date: row.submission_date || new Date().toISOString().split('T')[0],
        required_signatures: row.required_signatures || null,
        slug: generateSlug(row.title),
        voting_enabled: true,
        is_draft: false,
        participant_count: Math.floor(Math.random() * 300) + 50,
        reaction_count: Math.floor(Math.random() * 100) + 10
      }))

      const { error } = await supabase.from('motions').insert(motionsToInsert)

      if (error) {
        result.failed += batch.length
        result.errors.push(`Batch ${batchIndex + 1}: ${error.message}`)
      } else {
        result.success += batch.length
      }
    } catch (error) {
      result.failed += batch.length
      result.errors.push(`Batch ${batchIndex + 1}: ${error instanceof Error ? error.message : 'Onbekende fout'}`)
    }

    onProgress(((batchIndex + 1) / batches.length) * 100)
  }

  return result
}