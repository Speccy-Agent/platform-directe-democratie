import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

export interface ArchiefGemeente {
  /** Canonieke slug, bv. "venlo". */
  slug: string
  /** Canonieke naam, bv. "Venlo" (zonder "Gemeente "-voorvoegsel). */
  name: string
  /** Aantal moties in het archief. */
  aantal: number
  /** Breedtegraad, of null als de gemeente geen coördinaten heeft. */
  lat: number | null
  /** Lengtegraad, of null als de gemeente geen coördinaten heeft. */
  lon: number | null
}

/**
 * De gemeenten waarvoor het gemeentelijke motie-archief moties bevat,
 * met aantallen en (indien bekend) geografische coördinaten.
 *
 * De lijst komt van de RPC `get_gemeente_archief` op de ComMotie-API.
 */
export const useGemeenteArchief = () =>
  useQuery({
    queryKey: ['gemeente_archief'],
    queryFn: async (): Promise<ArchiefGemeente[]> => {
      const { data, error } = await supabase.rpc('get_gemeente_archief')
      if (error) throw error
      return (data as unknown as ArchiefGemeente[]) || []
    },
    staleTime: 60 * 60 * 1000,
  })

/** Berekent de afstand tussen twee coördinaten in kilometers (haversine). */
export const afstandKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/**
 * De dichtstbijzijnde gemeente uit een lijst, op basis van coördinaten.
 * Gemeenten zonder coördinaten worden overgeslagen.
 */
export const dichtstbijzijndeGemeente = (
  gemeenten: ArchiefGemeente[],
  lat: number,
  lon: number
): { gemeente: ArchiefGemeente; afstandKm: number } | null => {
  let beste: { gemeente: ArchiefGemeente; afstandKm: number } | null = null
  for (const g of gemeenten) {
    if (g.lat == null || g.lon == null) continue
    const d = afstandKm(lat, lon, g.lat, g.lon)
    if (!beste || d < beste.afstandKm) beste = { gemeente: g, afstandKm: d }
  }
  return beste
}
