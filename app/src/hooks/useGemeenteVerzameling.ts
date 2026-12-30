import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'
import { useGemeenteMotiesPaginated } from './useGemeenteMoties'
import { stripHtml } from '@/lib/utils'
import { beleidsveldUitWaarden } from '@/lib/beleidsveld'
import { canonicaliseerBeleidsveld } from '@/constants/policyFields'

/**
 * Eén motie in de verzameling van een gemeente.
 *
 * De verzameling bestaat uit twee bronnen die samen het volledige beeld
 * geven:
 *
 *   het archief (`gemeente_moties`)  de raadsstukken, met titel, status,
 *                                   indiener, stemming en de volledige tekst
 *                                   uit het PDF;
 *   het platform (`motions`)         de moties die burgers zelf op het platform
 *                                   indienen, met samenvatting, beleidsveld
 *                                   en discussie.
 *
 * De platformmoties zijn voor een deel een kopie van archiefmoties: de id
 * is `nb-<notubiz_id>`. Die worden samengevoegd tot één motie, zodat een
 * motie niet dubbel in de lijst staat maar wel alle velden heeft.
 */
export interface VerzamelingItem {
  /** Unieke sleutel binnen de lijst. */
  key: string
  notubizId: string
  gemeenteSlug: string
  gemeente: string
  title: string
  /** ISO-datum van de motie. */
  datum: string
  motionType: string
  status: string
  indiener: string
  medeondertekenaars: string
  portefeuillehouder: string
  partij: string
  commissie: string
  /** De ruwe waarde van het beleidsveld, zoals de database hem schrijft. */
  beleidsveld: string
  /**
   * Het canonieke beleidsveld (bv. 'Milieubeheer'). Leeg als de rij geen
   * herkenbaar beleidsveld heeft; die hoort dan bij 'Overig'.
   */
  beleidsveldCanoniek: string
  toelichting: string
  nummer: string
  /** De volledige tekst uit het PDF-stuk, als die al is opgehaald. */
  documentText: string
  heeftDocumentTekst: boolean
  mainDocumentUrl: string
  mainDocumentName: string
  answerDocumentUrl: string
  bron: string
  /** Heeft deze motie ook platformgegevens? */
  isPlatform: boolean
  /** Staat deze motie in het gemeentelijke archief? */
  isArchief: boolean
  /** Heeft deze motie ook platformgegevens (samenvatting, video)? */
  heeftPlatformdata: boolean
  /** De raadsstemming zoals die in het archief staat. */
  stemVoor: number | null
  stemTegen: number | null
  stemOnthouden: number | null
  aantalStemmen: number | null
  /** Alleen bij platformmoties. */
  platformSlug: string | null
  /**
   * De id waaronder de stemmen en reacties van deze motie staan.
   * Bij archiefmoties is dat de kale notubiz-id, bij alleen-platformmoties
   * de platform-id.
   */
  statsId: string
  shortDescription: string
}

interface PlatformMotie {
  id: string
  slug: string
  title: string
  gemeente: string
  status: string
  type: string
  submission_date: string
  created_at: string
  author: string
  party_name: string
  short_description: string
  full_description: string
  simplified_description: string
  category: string
  policy_fields: string
  is_draft: number
}

/** Het notubiz-id uit een platform-id ("nb-1215407" -> "1215407"). */
const notubizUitPlatformId = (id: string): string =>
  id.startsWith('nb-') ? id.slice(3) : id

/**
 * Alle moties van één gemeente: het archief en het platform samengevoegd.
 */
export const useGemeenteVerzameling = (
  slug: string,
  canonicalName: string,
  pageSize = 500
) => {
  const archief = useGemeenteMotiesPaginated(slug, pageSize)

  // De platformmoties van deze gemeente. De tabel is klein (138 rijen),
  // dus één verzoek volstaat.
  const platform = useQuery({
    queryKey: ['platform_moties', canonicalName],
    queryFn: async (): Promise<PlatformMotie[]> => {
      if (!canonicalName) return []
      const { data, error } = await supabase
        .from('motions')
        .select('*')
        .eq('gemeente', canonicalName)
        .eq('is_draft', false)
      if (error) throw error
      return (data as unknown as PlatformMotie[]) || []
    },
    enabled: !!canonicalName,
    staleTime: 5 * 60 * 1000,
  })

  const items = useMemo<VerzamelingItem[]>(() => {
    const platformOpId = new Map<string, PlatformMotie>()
    for (const m of platform.data || []) {
      platformOpId.set(notubizUitPlatformId(m.id), m)
    }

    const lijst: VerzamelingItem[] = (archief.data || []).map((a) => {
      const p = platformOpId.get(a.notubiz_id)
      if (p) platformOpId.delete(a.notubiz_id)
      // Het beleidsveld kan op meerdere plekken staan: de eigen kolom
      // policy_field, de archiefkolom beleidsveld, of de platformvelden
      // policy_fields/category. We nemen de eerste die te herkennen is.
      const ruwBeleidsveld = beleidsveldUitWaarden([
        a.policy_field,
        a.beleidsveld,
        a.policy_fields,
        p?.policy_fields,
        p?.category,
      ])
      return {
        key: `archief-${a.notubiz_id}`,
        notubizId: a.notubiz_id,
        gemeenteSlug: a.gemeente_slug,
        gemeente: a.gemeente,
        title: a.title,
        datum: a.motion_date || '',
        motionType: a.motion_type || '',
        status: a.status || '',
        indiener: a.indiener || (p ? p.author : ''),
        medeondertekenaars: a.medeondertekenaars || '',
        portefeuillehouder: a.portefeuillehouder || '',
        partij: a.partij || (p ? p.party_name : ''),
        commissie: a.commissie || '',
        beleidsveld: ruwBeleidsveld,
        beleidsveldCanoniek: canonicaliseerBeleidsveld(ruwBeleidsveld),
        toelichting: stripHtml(a.toelichting),
        nummer: a.nummer || '',
        documentText: (a as unknown as { document_text?: string }).document_text || '',
        heeftDocumentTekst: !!((a as unknown as { document_text?: string }).document_text),
        mainDocumentUrl: a.main_document_url || '',
        mainDocumentName: a.main_document_name || '',
        answerDocumentUrl: a.answer_document_url || '',
        bron: a.bron || '',
        isPlatform: !!p,
        isArchief: true,
        heeftPlatformdata: !!p,
        stemVoor: a.stem_voor,
        stemTegen: a.stem_tegen,
        stemOnthouden: a.stem_onthouden,
        aantalStemmen: a.aantal_stemmen,
        platformSlug: p ? p.slug : null,
        statsId: a.notubiz_id,
        shortDescription: p ? p.short_description || '' : '',
      }
    })

    // Platformmoties die niet in het archief staan (bijvoorbeeld een
    // burgerinitiatief) komen alsnog in de lijst.
    for (const [notubizId, p] of platformOpId) {
      // Een platformmotie heeft geen archiefrij; het beleidsveld komt dan
      // uit de platformvelden policy_fields of category.
      const ruwBeleidsveld = beleidsveldUitWaarden([
        p.policy_fields,
        p.category,
      ])
      lijst.push({
        key: `platform-${p.id}`,
        notubizId,
        gemeenteSlug: slug,
        gemeente: p.gemeente,
        title: p.title,
        datum: p.submission_date || p.created_at || '',
        motionType: p.type || 'Motie',
        status: p.status || '',
        indiener: p.author || '',
        medeondertekenaars: '',
        portefeuillehouder: '',
        partij: p.party_name || '',
        commissie: '',
        beleidsveld: ruwBeleidsveld,
        beleidsveldCanoniek: canonicaliseerBeleidsveld(ruwBeleidsveld),
        toelichting: p.short_description || p.simplified_description || '',
        nummer: '',
        documentText: p.full_description || '',
        heeftDocumentTekst: !!p.full_description,
        mainDocumentUrl: '',
        mainDocumentName: '',
        answerDocumentUrl: '',
        bron: 'platform',
        isPlatform: true,
        isArchief: false,
        heeftPlatformdata: true,
        stemVoor: null,
        stemTegen: null,
        stemOnthouden: null,
        aantalStemmen: null,
        platformSlug: p.slug,
        statsId: p.id,
        shortDescription: p.short_description || '',
      })
    }

    // Nieuwste eerst.
    lijst.sort((a, b) => (b.datum || '').localeCompare(a.datum || ''))
    return lijst
  }, [archief.data, platform.data, slug])

  return {
    items,
    isLoading: archief.isLoading || platform.isLoading,
    error: archief.error,
    pages: archief.pages,
    setPages: archief.setPages,
    heeftMeer: archief.heeftMeer,
    geladen: items.length,
    /** Het totaal uit de gemeententabel. */
    totaal: archief.data?.length ?? 0,
  }
}
