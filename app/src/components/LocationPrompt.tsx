import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LocateFixed, MapPin, X } from 'lucide-react'
import { useGemeenteArchief, dichtstbijzijndeGemeente } from '@/hooks/useGemeenteArchief'
import { useGeolocation } from '@/hooks/useGeolocation'
import { Button } from '@/components/ui/button'
import MunicipalityPicker from '@/components/MunicipalityPicker'
import {
  leesGekozenGemeenteSlug,
  schrijfGekozenGemeenteSlug,
  useGekozenGemeenteSlug,
} from '@/lib/gemeenteKeuze'

const GEVRAAGD_KEY = 'comotie.locatie.gevraagd'

const lees = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const schrijf = (key: string, waarde: string) => {
  try {
    localStorage.setItem(key, waarde)
  } catch {
    // Geen opslag beschikbaar (privacymodus); dan werkt het alleen nu.
  }
}

/**
 * Blok op de homepage dat de dichtstbijzijnde gemeente bepaalt.
 *
 * De browser wordt automatisch gevraagd om de locatie te delen bij het
 * openen van de pagina. De knop blijft als terugvaloptie: sommige
 * browsers (bijvoorbeeld Firefox) tonen alleen een locatievraag nadat de
 * gebruiker zelf op een knop heeft geklikt.
 *
 * De gevonden gemeente wordt meteen de actieve keuze: hij wordt opgeslagen
 * in dezelfde opslag als de navbar (`comotie.gekozen_gemeente`) en de
 * navbar werkt die keuze meteen bij.
 *
 * Privacy: de coördinaten blijven op het apparaat. De hook geeft ze terug
 * aan dit component, dat lokaal de dichtstbijzijnde gemeente bepaalt.
 * Alleen de slug van die gemeente gaat naar de server, als URL.
 */
export const LocationPrompt = () => {
  const navigate = useNavigate()
  const { data: gemeenten = [] } = useGemeenteArchief()
  const geo = useGeolocation()
  const [gekozen, setGekozen] = useState<{ naam: string; slug: string; afstand: number } | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const alGevraagd = useRef(false)

  // De keuze die elders (navbar) staat: die tonen we meteen.
  const gekozenSlug = useGekozenGemeenteSlug()

  const zetKeuze = (slug: string, naam: string, afstand: number) => {
    // Opslaan én de rest van de app op de hoogte brengen, zodat de
    // navbar dezelfde gemeente toont.
    schrijfGekozenGemeenteSlug(slug)
    setGekozen({ naam, slug, afstand })
  }

  const bepaalGemeente = (lat: number, lon: number) => {
    const dichtstbij = dichtstbijzijndeGemeente(gemeenten, lat, lon)
    if (!dichtstbij) return
    // Onthouden, zodat een volgende bezoek meteen de gemeente toont.
    zetKeuze(
      dichtstbij.gemeente.slug,
      dichtstbij.gemeente.name,
      Math.round(dichtstbij.afstandKm)
    )
  }

  // Automatisch vragen bij het laden van de pagina.
  useEffect(() => {
    if (alGevraagd.current) return
    alGevraagd.current = true

    // Eerst de gemeente van een vorige bezoek, als die nog past.
    const vorige = leesGekozenGemeenteSlug()
    if (vorige) {
      const g = gemeenten.find((x) => x.slug === vorige)
      if (g) {
        setGekozen({ naam: g.name, slug: g.slug, afstand: 0 })
        return
      }
    }

    // We vragen het maar één keer per browser; daarna is de knop er.
    if (lees(GEVRAAGD_KEY)) return
    schrijf(GEVRAAGD_KEY, '1')

    geo.vraagLocatie().then((res) => {
      if (res.status === 'toegestaan' && res.lat != null && res.lon != null) {
        bepaalGemeente(res.lat, res.lon)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gemeenten])

  // Een keuze die elders in de app gemaakt wordt (bijvoorbeeld in de
  // navbar) meteen hier tonen.
  useEffect(() => {
    if (!gekozenSlug) return
    if (gekozen?.slug === gekozenSlug) return
    const g = gemeenten.find((x) => x.slug === gekozenSlug)
    if (g) setGekozen({ naam: g.name, slug: g.slug, afstand: 0 })
  }, [gekozenSlug, gemeenten, gekozen?.slug])

  const start = async () => {
    const res = await geo.vraagLocatie()
    if (res.status !== 'toegestaan' || res.lat == null || res.lon == null) return
    bepaalGemeente(res.lat, res.lon)
  }

  const ga = () => {
    if (gekozen) navigate(`/${gekozen.slug}/moties`)
  }

  if (dismissed) return null

  return (
    <section className="mx-auto w-full max-w-[1240px] px-6 py-12">
      <div className="relative overflow-hidden rounded-[18px] border border-rule bg-surface p-6 sm:p-8">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Sluiten"
          className="absolute right-3 top-3 rounded-md p-1 text-ink3 transition-colors hover:bg-surface2 hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        {gekozen ? (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-petrol" />
              <div>
                <h2 className="font-display text-[19px] font-semibold tracking-[-0.012em] text-ink">
                  Jouw gemeente: {gekozen.naam}
                </h2>
                <p className="mt-1 text-sm text-ink2">
                  {gekozen.afstand > 0
                    ? `Op basis van je locatie (${gekozen.afstand} km weg). Bekijk de moties van ${gekozen.naam}.`
                    : `Bekijk de moties van ${gekozen.naam}.`}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="ghost"
                onClick={() => setPickerOpen(true)}
                className="rounded-full border border-rule bg-surface font-semibold text-ink hover:border-petrol hover:text-petrol"
              >
                Andere gemeente
              </Button>
              <Button
                onClick={ga}
                className="rounded-full bg-petrol-fill font-semibold text-white hover:bg-petrol-fill-hover"
              >
                Bekijk moties
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <LocateFixed className="mt-1 h-5 w-5 shrink-0 text-petrol" />
              <div>
                <h2 className="font-display text-[19px] font-semibold tracking-[-0.012em] text-ink">
                  Moties uit jouw gemeente
                </h2>
                <p className="mt-1 text-sm text-ink2">
                  Laat de browser je locatie bepalen, dan tonen we meteen de moties van de
                  dichtstbijzijnde gemeente. Je locatie blijft op je eigen apparaat.
                </p>
                {geo.status !== 'idle' && geo.status !== 'vraagt' && geo.bericht && (
                  <p className="mt-2 text-sm text-ink3">{geo.bericht}</p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="ghost"
                onClick={() => setPickerOpen(true)}
                className="rounded-full border border-rule bg-surface font-semibold text-ink hover:border-petrol hover:text-petrol"
              >
                Kies zelf
              </Button>
              <Button
                onClick={start}
                disabled={geo.status === 'vraagt'}
                className="rounded-full bg-petrol-fill font-semibold text-white hover:bg-petrol-fill-hover"
              >
                {geo.status === 'vraagt' ? 'Bezig…' : 'Gebruik mijn locatie'}
              </Button>
            </div>
          </div>
        )}

        <MunicipalityPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          titel="Kies een andere gemeente"
        />
      </div>
    </section>
  )
}

export default LocationPrompt
