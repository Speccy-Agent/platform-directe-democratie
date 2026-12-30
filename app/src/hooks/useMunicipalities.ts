import { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'

export interface Municipality {
  /** Canonieke naam, zoals de server hem teruggeeft (bijv. "Breda"). */
  name: string
  /** Slug van de gemeente (bijv. "breda"). */
  slug: string
}

/**
 * De RPC `get_dutch_municipalities` levert objects terug:
 * [{ name: "Breda", slug: "breda" }, ...].
 * We normaliseren defensief: mocht de server (nog) losse strings geven,
 * dan maken we er zelf objecten van.
 */
const normalizeMunicipalities = (data: unknown): Municipality[] => {
  if (!Array.isArray(data)) return []

  const seen = new Set<string>()
  const result: Municipality[] = []

  for (const entry of data) {
    if (typeof entry === 'string') {
      const name = entry.trim()
      if (!name || seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      result.push({ name, slug: slugifyMunicipality(name) })
      continue
    }

    if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>
      const name = typeof record.name === 'string' ? record.name.trim() : ''
      if (!name || seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      const slug = typeof record.slug === 'string' && record.slug.trim()
        ? record.slug.trim()
        : slugifyMunicipality(name)
      result.push({ name, slug })
    }
  }

  return result
}

/** Vertaalt een gemeentenaam naar een slug (fallback voor oude responses). */
export const slugifyMunicipality = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

/**
 * Zoekt de canonieke naam op basis van een naam óf slug.
 * Zo wordt een eventueel opgeslagen slug alsnog de canonieke naam.
 */
export const resolveMunicipalityName = (
  value: string | undefined | null,
  municipalities: Municipality[]
): string => {
  if (!value) return ''
  const trimmed = value.trim()
  const match = municipalities.find(
    (m) => m.name.toLowerCase() === trimmed.toLowerCase() || m.slug.toLowerCase() === trimmed.toLowerCase()
  )
  return match ? match.name : trimmed
}

export const useMunicipalities = () => {
  const [municipalities, setMunicipalities] = useState<Municipality[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchMunicipalities = async () => {
      try {
        const { data, error } = await supabase
          .rpc('get_dutch_municipalities')

        if (error) {
          setError(error.message)
        } else {
          setMunicipalities(normalizeMunicipalities(data))
        }
      } catch (err) {
        setError('Fout bij laden gemeenten')
        console.error('Error fetching municipalities:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchMunicipalities()
  }, [])

  return { municipalities, loading, error }
}

export const useCanChangeGemeente = (userId: string | undefined) => {
  const [canChange, setCanChange] = useState<boolean>(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkCanChange = async () => {
      if (!userId) {
        setLoading(false)
        return
      }

      try {
        const { data, error } = await supabase
          .rpc('can_change_gemeente', { _user_id: userId })

        if (error) {
          console.error('Error checking gemeente change:', error)
          setCanChange(false)
        } else {
          setCanChange(data)
        }
      } catch (err) {
        console.error('Error:', err)
        setCanChange(false)
      } finally {
        setLoading(false)
      }
    }

    checkCanChange()
  }, [userId])

  return { canChange, loading }
}
