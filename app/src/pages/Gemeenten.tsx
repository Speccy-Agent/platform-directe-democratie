import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Search } from 'lucide-react'
import SEO from '@/components/SEO'
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { brand } from '@/config/branding'

/**
 * Overzicht van alle gemeenten waarvoor openbare moties beschikbaar zijn.
 *
 * Dit is de "ingang" die ontbrak: het gemeentelijke archief stond live in
 * de database, maar nergens in de interface was een link ernaar te vinden.
 */
const Gemeenten = () => {
  const { data: gemeenten = [], isLoading } = useGemeenteArchief()
  const [zoekterm, setZoekterm] = useState('')

  const gefilterd = useMemo(() => {
    const q = zoekterm.trim().toLowerCase()
    if (!q) return gemeenten
    return gemeenten.filter(
      (g) => g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q)
    )
  }, [gemeenten, zoekterm])

  const totaal = gemeenten.reduce((sum, g) => sum + g.aantal, 0)

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Gemeenten met moties — ${brand.name}`,
    description:
      'Alle Nederlandse gemeenten waarvan de raadsbesluiten en moties openbaar beschikbaar zijn.',
    url: `${brand.publicUrl}/gemeenten`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: gemeenten.length,
      itemListElement: gemeenten.slice(0, 100).map((g, index) => ({
        '@type': 'GovernmentService',
        position: index + 1,
        name: g.name,
        url: `${brand.publicUrl}/${g.slug}/moties`,
      })),
    },
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`Alle gemeenten met moties | ${brand.name}`}
        description={`Bekijk de moties van ${gemeenten.length} Nederlandse gemeenten. In totaal ${totaal.toLocaleString('nl-NL')} openbare moties.`}
        url="/gemeenten"
        structuredData={structuredData}
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Moties per gemeente
          </h1>
          <p className="mt-2 text-muted-foreground">
            {isLoading
              ? 'Gemeenten laden…'
              : `${gemeenten.length} gemeenten · ${totaal.toLocaleString('nl-NL')} openbare moties en amendementen`}
          </p>
        </div>

        <div className="relative mb-8 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={zoekterm}
            onChange={(e) => setZoekterm(e.target.value)}
            placeholder="Zoek je gemeente…"
            className="pl-9"
          />
        </div>

        {gefilterd.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">
            Geen gemeente gevonden voor “{zoekterm}”.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {gefilterd.map((g) => (
              <li key={g.slug}>
                <Link
                  to={`/${g.slug}/moties`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate font-medium">{g.name}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                    {g.aantal.toLocaleString('nl-NL')}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-10">
          <Button variant="outline" asChild>
            <Link to="/">Terug naar de homepage</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

export default Gemeenten
