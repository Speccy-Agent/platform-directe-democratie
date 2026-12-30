import React, { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronsUpDown, Lock, MapPin, Search } from 'lucide-react'
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief'
import { useAuth } from '@/contexts/AuthContext'
import {
  matchGemeente,
  schrijfGekozenGemeenteSlug,
  useGekozenGemeenteSlug,
} from '@/lib/gemeenteKeuze'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

/**
 * Gemeentekeuze in de navigatiebalk.
 *
 * Voor een bezoeker blijft de keuze wisselbaar en wordt die onthouden
 * (localStorage), zodat je niet elke keer opnieuw hoeft te zoeken. Staat
 * de browser op een gemeentepagina, dan toont de balk díe gemeente.
 *
 * Voor een ingelogde gebruiker met een profielgemeente staat de gemeente
 * vast: het profiel is de bron van waarheid (de API filtert de moties
 * immers ook server-side op die gemeente). Beheerders en moderators
 * mogen wel wisselen.
 */
export const NavbarGemeenteSelect = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { data: gemeenten = [] } = useGemeenteArchief()
  const { user, userGemeente, isAdmin, userRole } = useAuth()
  const [open, setOpen] = useState(false)
  const [zoekterm, setZoekterm] = useState('')
  const onthouden = useGekozenGemeenteSlug()

  // Beheerders en moderators kieken zelf welke gemeente ze bekijken.
  const magWisselen = isAdmin || userRole === 'moderator'

  // De gemeente uit het profiel (naam, bv. "Venlo" of "Gemeente Venlo"),
  // gekoppeld aan de archieflijst.
  const profielGemeente = useMemo(
    () => (userGemeente ? matchGemeente(userGemeente, gemeenten) : null),
    [userGemeente, gemeenten]
  )

  // Ingelogd én een profielgemeente? Dan staat de gemeente vast.
  const vast = !!user && !!userGemeente && !magWisselen

  // Staat de browser op een gemeentepagina, dan is dat de huidige gemeente.
  const slugUitUrl = location.pathname.match(/^\/([a-z0-9-]+)\/moties/i)?.[1] ?? ''
  const huidige = useMemo(() => {
    if (vast) return profielGemeente
    const slug = slugUitUrl || onthouden || ''
    return gemeenten.find((g) => g.slug === slug) || null
  }, [vast, profielGemeente, slugUitUrl, onthouden, gemeenten])

  // De vastgezette gemeente wordt ook opgeslagen, zodat de rest van de
  // app (en de locatie-autoselectie) dezelfde gemeente gebruikt.
  useEffect(() => {
    if (!vast || !profielGemeente) return
    if (onthouden === profielGemeente.slug) return
    schrijfGekozenGemeenteSlug(profielGemeente.slug)
  }, [vast, profielGemeente, onthouden])

  const gefilterd = useMemo(() => {
    const q = zoekterm.trim().toLowerCase()
    if (!q) return gemeenten
    return gemeenten.filter(
      (g) => g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q)
    )
  }, [gemeenten, zoekterm])

  const kies = (slug: string) => {
    setOpen(false)
    setZoekterm('')
    schrijfGekozenGemeenteSlug(slug)
    navigate(`/${slug}/moties`)
  }

  // Toon de gemeente zonder het "gemeente "-voorvoegsel.
  const profielNaam = (userGemeente || '').replace(/^gemeente\s+/i, '').trim()
  const weergave = vast
    ? profielGemeente?.name || profielNaam || 'Gemeente'
    : huidige?.name || 'Gemeente'

  if (vast) {
    // Vaste gemeente: geen wisselmogelijkheid, wel duidelijk zichtbaar
    // dat het om de eigen gemeente van de gebruiker gaat.
    return (
      <Button
        variant="ghost"
        className="h-9 gap-2 px-2 text-sm font-normal cursor-default"
        aria-label={`Je gemeente: ${weergave}`}
        title="Je gemeente staat vast op je profiel"
      >
        <MapPin className="h-4 w-4 shrink-0 opacity-70" />
        <span className="hidden max-w-[9rem] truncate sm:inline">{weergave}</span>
        <Lock
          className="hidden h-3.5 w-3.5 shrink-0 opacity-50 sm:inline"
          aria-hidden="true"
        />
      </Button>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 gap-2 px-2 text-sm font-normal"
          aria-label="Kies je gemeente"
        >
          <MapPin className="h-4 w-4 shrink-0 opacity-70" />
          <span className="hidden max-w-[9rem] truncate sm:inline">
            {huidige ? huidige.name : 'Gemeente'}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-0" align="end">
        <div className="border-b p-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={zoekterm}
              onChange={(e) => setZoekterm(e.target.value)}
              placeholder="Zoek gemeente…"
              className="h-9 pl-8"
            />
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto p-1">
          {gefilterd.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Geen gemeente gevonden voor “{zoekterm}”.
            </p>
          ) : (
            gefilterd.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => kies(g.slug)}
                className="flex w-full items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate">{g.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {g.aantal.toLocaleString('nl-NL')}
                  </span>
                  {g.slug === huidige?.slug && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default NavbarGemeenteSelect
