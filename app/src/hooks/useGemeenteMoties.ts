import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/integrations/comotie-api/client'

export interface GemeenteMotion {
  notubiz_id: string
  gemeente_slug: string
  gemeente: string
  title: string
  motion_date: string
  motion_type: string
  status: string
  indiener: string
  medeondertekenaars: string
  portefeuillehouder: string
  beleidsveld: string
  /**
   * De eigen beleidsveldkolom. Die bestaat nog niet in de live database,
   * maar de API kan hem al teruggeven; de code gaat er daarom van uit dat
   * deze kolom aanwezig is.
   */
  policy_field?: string | null
  /** Een lijst met beleidsvelden (JSON-array of komma-gescheiden). */
  policy_fields?: string | null
  /** De platformcategorie; in de praktijk het hoofdbeleidsveld. */
  category?: string | null
  toelichting: string
  nummer: string
  partij: string
  commissie: string
  main_document_url: string
  main_document_name: string
  /** Het externe statusbewijs (besluitenlijst, raadsverslag, statusoverzicht). */
  status_bron?: string | null
  /** De datum van de raadsvergadering waarin de motie is behandeld. */
  raadsvergaderingsdatum?: string | null
  answer_document_url: string
  bron: string
  /** De volledige tekst uit het motie-PDF, als die is gehaald. */
  document_text?: string
  /** Status van de tekstextractie: "ok", "leeg" of "fout". */
  document_text_status?: string | null
  /** Geaggregeerde raadsstemming (AVG: alleen de telling, geen namen). */
  stem_voor: number | null
  stem_tegen: number | null
  stem_onthouden: number | null
  aantal_stemmen: number | null
}

export interface Gemeente {
  slug: string
  gemeente: string
  aantal: number
  laatste_crawl: string
}

/** Alle gemeenten waarvoor moties beschikbaar zijn. */
export const useGemeenten = () =>
  useQuery({
    queryKey: ['gemeenten'],
    queryFn: async (): Promise<Gemeente[]> => {
      const { data, error } = await supabase
        .from('gemeenten')
        .select('*')
        .order('gemeente', { ascending: true })

      if (error) throw error
      return (data as unknown as Gemeente[]) || []
    },
    staleTime: 60 * 60 * 1000,
  })

/** Moties van één gemeente, nieuwste eerst. */
export const useGemeenteMoties = (slug: string, limit = 500) =>
  useQuery({
    queryKey: ['gemeente_moties', slug, limit],
    queryFn: async (): Promise<GemeenteMotion[]> => {
      const { data, error } = await supabase
        .from('gemeente_moties')
        .select('*')
        .eq('gemeente_slug', slug)
        .order('motion_date', { ascending: false })
        .limit(limit)

      if (error) throw error
      return (data as unknown as GemeenteMotion[]) || []
    },
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
  })

/**
 * Moties van één gemeente met paginering.
 *
 * De harde limiet van 500 liet grote gemeenten (Amsterdam heeft ruim 11.000
 * moties) maar een fractie zien. Met `offset` kunnen we nu doorladen.
 */
export const useGemeenteMotiesPaginated = (slug: string, pageSize = 500) => {
  // Het aantal geladen pagina's. We halen steeds de EERSTE N rijen op
  // (niet met een offset), zodat de lijst cumulatief is: bij "meer laden"
  // komt de volgende pagina onderaan bij, in plaats van de vorige te
  // vervangen.
  //
  // De API haalt de rijen in één keer op; de grootste gemeente (Amsterdam)
  // heeft ruim 11.000 moties, dus 23 verzoeken van 500 is geen probleem.
  const [pages, setPages] = useState(1)

  const query = useQuery({
    queryKey: ['gemeente_moties', slug, pageSize, pages],
    queryFn: async (): Promise<GemeenteMotion[]> => {
      const { data, error } = await supabase
        .from('gemeente_moties')
        .select('*')
        .eq('gemeente_slug', slug)
        .order('motion_date', { ascending: false })
        .limit(pageSize * pages)

      if (error) throw error
      return (data as unknown as GemeenteMotion[]) || []
    },
    enabled: !!slug,
    staleTime: 5 * 60 * 1000,
  })

  // Bij een nieuwe gemeente terug naar de eerste pagina.
  useEffect(() => {
    setPages(1)
  }, [slug])

  return {
    ...query,
    pages,
    setPages,
    /** Het aantal rijen dat nu in de lijst staat. */
    geladen: query.data ? query.data.length : 0,
    /** Nog een pagina laden? */
    heeftMeer: query.data ? query.data.length >= pageSize * pages : false,
  }
}
