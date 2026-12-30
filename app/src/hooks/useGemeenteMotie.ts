import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { GemeenteMotion } from './useGemeenteMoties'
import { stripHtml } from '@/lib/utils'
import { beleidsveldUitWaarden } from '@/lib/beleidsveld'
import { canonicaliseerBeleidsveld } from '@/constants/policyFields'

/**
 * Een motie uit het gemeentelijke archief, aangevuld met de gegevens die
 * alleen in de platformtabel `motions` staan.
 *
 * De twee bronnen vallen grotendeels samen:
 *
 *   gemeente_moties  173.650 rijen, 258 gemeenten, volledige NotuBiz-metadata
 *   motions             138 rijen, alleen Breda, maar met uitgebreide tekst
 *                     (samenvatting, beleidsvelden, categorie, video)
 *
 * In de platformtabel is de id opgebouwd als "nb-<notubiz_id>", dus de
 * join op notubiz_id is eenduidig.
 */
export interface GemeenteMotieDetail extends GemeenteMotion {
  /** De volledige tekst uit het motie-PDF (camelCase-variant van document_text). */
  documentText: string
  /**
   * Het canonieke beleidsveld (bv. 'Milieubeheer'). Leeg als de motie geen
   * herkenbaar beleidsveld heeft.
   */
  beleidsveldCanoniek: string
  /** Status van de tekstextractie: "ok", "leeg" of "fout". */
  documentTextStatus: string | null
  /** De burger-vriendelijke versie van de motie, in bulk gegenereerd. */
  simpleDescription: string
  /** De uitgebreide gegevens uit de platformtabel, als die bestaan. */
  platform?: {
    id: string
    slug: string
    short_description: string
    full_description: string
    simplified_description: string
    category: string
    policy_fields: string
    video_url: string
    video_type: string | null
    council_member_name: string
    party_name: string
    participant_count: number
    voting_enabled: number
  } | null
}

/** Haalt de platformgegevens op die bij een notubiz_id horen. */
export const useGemeenteMotie = (slug: string, notubizId: string) =>
  useQuery({
    queryKey: ['gemeente_motie', slug, notubizId],
    queryFn: async (): Promise<GemeenteMotieDetail | null> => {
      if (!slug || !notubizId) return null

      const { data: archief, error: archiefError } = await supabase
        .from('gemeente_moties')
        .select('*')
        .eq('gemeente_slug', slug)
        .eq('notubiz_id', notubizId)
        .maybeSingle()

      if (archiefError) throw archiefError
      if (!archief) return null

      // De platformtabel gebruikt "nb-<notubiz_id>" als id.
      const { data: platform, error: platformError } = await supabase
        .from('motions')
        .select('*')
        .eq('id', `nb-${notubizId}`)
        .maybeSingle()

      if (platformError) {
        // Het ontbreken van de platformrij is geen fout: de meeste
        // archief-moties hebben geen platformversie.
        console.warn('Platformgegevens niet ophalen:', platformError)
      }

      const archiefRij = archief as unknown as Record<string, unknown>

      // Het beleidsveld kan op verschillende plekken staan: de eigen kolom
      // policy_field, de archiefkolom beleidsveld, of de platformvelden
      // policy_fields/category. We nemen de eerste die te herkennen is.
      const ruwBeleidsveld = beleidsveldUitWaarden([
        archiefRij.policy_field as string | null,
        archiefRij.beleidsveld as string | null,
        archiefRij.policy_fields as string | null,
        (platform?.policy_fields as string | null) ?? null,
        (platform?.category as string | null) ?? null,
      ])

      return {
        ...(archiefRij as unknown as GemeenteMotion),
        // De pagina werkt met camelCase; de database kolom is snake_case.
        documentText: String(archiefRij.document_text || ''),
        beleidsveld: ruwBeleidsveld,
        beleidsveldCanoniek: canonicaliseerBeleidsveld(ruwBeleidsveld),
        toelichting: stripHtml(String(archiefRij.toelichting || '')),
        documentTextStatus: (archiefRij.document_text_status as string) || null,
        simpleDescription: String(archiefRij.simple_description || ''),
        platform: platform
          ? {
              id: platform.id,
              slug: platform.slug,
              short_description: platform.short_description || '',
              full_description: platform.full_description || '',
              simplified_description: platform.simplified_description || '',
              category: platform.category || '',
              policy_fields: platform.policy_fields || '',
              video_url: platform.video_url || '',
              video_type: platform.video_type || null,
              council_member_name: platform.council_member_name || '',
              party_name: platform.party_name || '',
              participant_count: Number(platform.participant_count) || 0,
              voting_enabled: Number(platform.voting_enabled) || 0,
            }
          : null,
      }
    },
    enabled: !!slug && !!notubizId,
    staleTime: 5 * 60 * 1000,
  })

/**
 * De raadsstemming zoals die in het archief staat: hoe de raad heeft
 * gestemd (voor/tegen/onthouden). Dit is iets anders dan de burgerstemming
 * die bezoekers via de site uitbrengen.
 */
export const raadsstemming = (m: {
  stem_voor: number | null
  stem_tegen: number | null
  stem_onthouden: number | null
  aantal_stemmen: number | null
}) => {
  const voor = Number(m.stem_voor) || 0
  const tegen = Number(m.stem_tegen) || 0
  const onthouden = Number(m.stem_onthouden) || 0
  const totaal = Number(m.aantal_stemmen) || voor + tegen + onthouden
  return { voor, tegen, onthouden, totaal }
}
