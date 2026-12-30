import React, { useMemo, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import SEO from '@/components/SEO'
import MunicipalityPicker from '@/components/MunicipalityPicker'
import MotiesHeader from '@/components/MotiesHeader'
import GemeenteMotiesFilters from '@/components/GemeenteMotiesFilters'
import GemeenteMotionCard from '@/components/MotionCard/GemeenteMotionCard'
import { useGemeenten } from '@/hooks/useGemeenteMoties'
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief'
import { useGemeenteVerzameling } from '@/hooks/useGemeenteVerzameling'
import { useGemeenteCardStats } from '@/hooks/useGemeenteCardStats'
import { FILTER_ALL } from '@/constants/motionFilters'
import { canonicaliseerBeleidsveld, OVERIG } from '@/constants/policyFields'
import { brand } from '@/config/branding'

/**
 * Alle moties van één gemeente.
 *
 * De opmaak is dezelfde als die van /moties: dezelfde kop, dezelfde
 * filterbalk en dezelfde kaarten. De kaarten dragen de gegevens van de
 * archiefmotie, waaronder de raadsstemming.
 */
const GemeenteMoties = () => {
  const { gemeente: slugParam } = useParams<{ gemeente: string }>()
  const slug = (slugParam || '').toLowerCase()
  const navigate = useNavigate()

  const [zoekterm, setZoekterm] = useState('')
  const [statusFilter, setStatusFilter] = useState(FILTER_ALL)
  const [typeFilter, setTypeFilter] = useState(FILTER_ALL)
  const [beleidsveldFilter, setBeleidsveldFilter] = useState(FILTER_ALL)
  const [sortBy, setSortBy] = useState('Nieuwste eerst')

  const [pickerOpen, setPickerOpen] = useState(false)

  const { data: gemeenten = [], isLoading: loadingGemeenten } = useGemeenten()
  // Het archief levert de canonieke naam; sommige slugs hebben in de
  // brondata een typefout in de naam ("Kaag En Brasssem").
  const { data: archief = [] } = useGemeenteArchief()
  const gemeente = gemeenten.find((g) => g.slug === slug)
  const archiefGemeente = archief.find((g) => g.slug === slug)
  const canoniekeNaam = archiefGemeente?.name || gemeente?.gemeente || ''

  // De verzameling voegt het gemeentelijke archief samen met de moties
  // die burgers op het platform hebben ingediend voor deze gemeente.
  const {
    items: moties = [],
    isLoading: loadingMoties,
    error,
    pages,
    setPages,
    heeftMeer,
    geladen,
  } = useGemeenteVerzameling(slug, canoniekeNaam)

  // De totaalstand komt uit de gemeenten-tabel; de lijst is gepagineerd.
  const totaal = gemeente?.aantal ?? archiefGemeente?.aantal ?? 0

  // Het archief bevat dezelfde status in verschillende schrijfwijzen
  // ("Aangenomen" en "aangenomen"). We tonen elke status één keer en
  // vergelijken hoofdletterongevoelig, zodat de filter niet de helft
  // van de moties weglaten.
  const statusOpties = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of moties) {
      const s = (m.status || '').trim()
      if (!s) continue
      const sleutel = s.toLowerCase()
      if (!map.has(sleutel)) map.set(sleutel, s)
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'nl'))
  }, [moties])

  const typeOpties = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of moties) {
      const t = (m.motionType || '').trim()
      if (!t) continue
      const sleutel = t.toLowerCase()
      if (!map.has(sleutel)) map.set(sleutel, t)
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'nl'))
  }, [moties])

  const gefilterd = useMemo(() => {
    let lijst = moties
    if (zoekterm) {
      const q = zoekterm.toLowerCase()
      lijst = lijst.filter(m =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.indiener || '').toLowerCase().includes(q) ||
        (m.beleidsveld || '').toLowerCase().includes(q) ||
        (m.beleidsveldCanoniek || '').toLowerCase().includes(q) ||
        (m.nummer || '').toLowerCase().includes(q) ||
        (m.partij || '').toLowerCase().includes(q)
      )
    }
    if (statusFilter !== FILTER_ALL) {
      const q = statusFilter.toLowerCase()
      lijst = lijst.filter(m => (m.status || '').trim().toLowerCase() === q)
    }
    if (typeFilter !== FILTER_ALL) {
      const q = typeFilter.toLowerCase()
      lijst = lijst.filter(m => (m.motionType || '').trim().toLowerCase() === q)
    }
    // Het beleidsveld vergelijken we canoniek: de database kan 'OMGEVING',
    // 'Bestuur & Beleid' of 'Commissie Ruimte en Verkeer' schrijven, en
    // dat is allemaal hetzelfde veld. Moties zonder herkenbaar beleidsveld
    // horen bij 'Overig'.
    if (beleidsveldFilter !== FILTER_ALL) {
      lijst = lijst.filter(m => {
        const veld = canonicaliseerBeleidsveld(m.beleidsveldCanoniek || m.beleidsveld)
        if (beleidsveldFilter === OVERIG) return !veld
        return veld === beleidsveldFilter
      })
    }
    return lijst
  }, [moties, zoekterm, statusFilter, typeFilter, beleidsveldFilter])

  // De tellingen van stemmen en reacties komen in bulk binnen, zodat de
  // kaarten geen eigen verzoek per stuk doen.
  const { data: cardStats = {} } = useGemeenteCardStats(
    gefilterd.map(m => m.statsId)
  )

  const gesorteerd = useMemo(() => {
    const lijst = [...gefilterd]
    if (sortBy === 'Meeste raadsstemming') {
      lijst.sort((a, b) => (b.aantalStemmen || 0) - (a.aantalStemmen || 0))
    } else if (sortBy === 'Meeste reacties') {
      lijst.sort(
        (a, b) =>
          (cardStats[b.statsId]?.commentCount || 0) -
          (cardStats[a.statsId]?.commentCount || 0)
      )
    }
    return lijst
  }, [gefilterd, sortBy, cardStats])

  const titel =
    archiefGemeente?.name ||
    gemeente?.gemeente ||
    (slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : 'Gemeente')

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": `Moties ${titel}`,
    "description": `Alle moties en amendementen van gemeente ${titel}`,
    "url": `${brand.publicUrl}/${slug}/moties`,
    "mainEntity": {
      "@type": "ItemList",
      "numberOfItems": gefilterd.length,
      "itemListElement": gefilterd.slice(0, 20).map((m, index) => ({
        "@type": "GovernmentService",
        "position": index + 1,
        "name": m.title,
        "url": m.mainDocumentUrl || `${brand.publicUrl}/${slug}/moties`
      }))
    }
  }

  // Elke motie heeft een eigen pagina met alle gegevens. Moties uit het
  // archief hebben hun eigen detailpagina; alleen platformmoties zonder
  // archiefrij verwijzen naar de bestaande pagina op het platform.
  const openMotie = (item: (typeof moties)[number]) => {
    const href = item.isArchief
      ? `/${slug}/moties/${item.notubizId}`
      : `/motie/${item.platformSlug}`
    navigate(href)
  }

  if (error) {
    return (
      <div className="min-h-screen bg-paper p-4">
        <div className="max-w-4xl mx-auto text-center py-12">
          <p className="text-red-600 mb-4">Er is een fout opgetreden bij het laden van de moties.</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-petrol-fill text-white px-4 py-2 rounded hover:bg-petrol-fill-hover"
          >
            Probeer opnieuw
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`Moties ${titel} | ${brand.name}`}
        description={`Bekijk alle moties en amendementen die zijn ingediend bij gemeente ${titel}. Archief uit de officiële NotuBiz-raadsinformatie.`}
        keywords={`moties ${titel.toLowerCase()}, gemeenteraad, amendementen, lokale democratie, raadsstukken`}
        url={`/${slug}/moties`}
        structuredData={structuredData}
      />

      <MotiesHeader
        title={`Moties ${titel}`}
        subtitle={`Alle moties en amendementen van gemeente ${titel}, uit de officiële NotuBiz-raadsinformatie.`}
      >
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/gemeenten"
            className="rounded border border-gray-300 dark:border-rule bg-white/60 dark:bg-surface2/60 px-3 py-1.5 text-sm text-gray-700 dark:text-ink2 hover:bg-white dark:hover:bg-slate-800"
          >
            Alle gemeenten
          </Link>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="rounded border border-gray-300 dark:border-rule bg-white/60 dark:bg-surface2/60 px-3 py-1.5 text-sm text-gray-700 dark:text-ink2 hover:bg-white dark:hover:bg-slate-800"
          >
            Andere gemeente
          </button>
        </div>
      </MotiesHeader>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <GemeenteMotiesFilters
          searchTerm={zoekterm}
          setSearchTerm={setZoekterm}
          sortBy={sortBy}
          setSortBy={setSortBy}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          beleidsveldFilter={beleidsveldFilter}
          setBeleidsveldFilter={setBeleidsveldFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          typeOptions={typeOpties}
          statusOptions={statusOpties}
        />

        <p className="mb-4 text-sm text-ink3">
          {loadingMoties
            ? 'Moties laden…'
            : `${Math.min(gesorteerd.length, totaal || gesorteerd.length)} van ${totaal || gesorteerd.length} moties${
                gesorteerd.length < totaal ? ' (deel 1 geladen)' : ''
              }`}
          {gemeente?.laatste_crawl && (
            <span className="ml-2 text-ink3">
              (bijgewerkt {gemeente.laatste_crawl.slice(0, 10)})
            </span>
          )}
        </p>

        {loadingMoties || loadingGemeenten ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-64 rounded-lg bg-gray-200 dark:bg-surface2 animate-pulse"
              />
            ))}
          </div>
        ) : gesorteerd.length === 0 ? (
          <div className="rounded-lg border border-gray-200 dark:border-rule bg-white dark:bg-surface2 p-8 text-center">
            <p className="text-ink2">
              {moties.length === 0
                ? `Voor gemeente ${titel} zijn nog geen moties beschikbaar.`
                : 'Geen moties gevonden met deze filters.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {gesorteerd.map((m) => (
              <GemeenteMotionCard
                key={m.key}
                item={m}
                onClick={openMotie}
                stats={cardStats[m.statsId]}
              />
            ))}
          </div>
        )}

        {heeftMeer && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setPages(p => p + 1)}
              disabled={loadingMoties}
              className="rounded border border-gray-300 dark:border-rule px-4 py-2 text-sm font-medium text-gray-700 dark:text-ink2 hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              {loadingMoties ? 'Laden…' : `Meer moties laden (${geladen} van ${totaal})`}
            </button>
          </div>
        )}

        <MunicipalityPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          huidigeSlug={slug}
          titel="Kies een andere gemeente"
        />
      </div>
    </div>
  )
}

export default GemeenteMoties
