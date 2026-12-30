import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Search } from 'lucide-react'
import { useGemeenteArchief, ArchiefGemeente } from '@/hooks/useGemeenteArchief'
import { schrijfGekozenGemeenteSlug } from '@/lib/gemeenteKeuze'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface MunicipalityPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Slug die al gekozen is; die wordt gemarkeerd. */
  huidigeSlug?: string
  /** Label boven het zoekveld. */
  titel?: string
}

/**
 * Kiezer voor de gemeente waarvan de bezoeker de moties wil zien.
 *
 * De lijst komt uit het gemeentelijke archief (`get_gemeente_archief`), dus
 * het zijn precies de gemeenten waarvoor er ook moties zijn. Andere
 * gemeenten worden apart ingevoerd, zoals gevraagd: de gebruiker zoekt ze
 * hier op.
 */
export const MunicipalityPicker = ({
  open,
  onOpenChange,
  huidigeSlug,
  titel = 'Kies je gemeente',
}: MunicipalityPickerProps) => {
  const navigate = useNavigate()
  const { data: gemeenten = [], isLoading } = useGemeenteArchief()
  const [zoekterm, setZoekterm] = useState('')

  const gefilterd = useMemo(() => {
    const q = zoekterm.trim().toLowerCase()
    if (!q) return gemeenten
    return gemeenten.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q)
    )
  }, [gemeenten, zoekterm])

  const kies = (g: ArchiefGemeente) => {
    onOpenChange(false)
    setZoekterm('')
    // De gekozen gemeente wordt meteen de actieve keuze in de navbar.
    schrijfGekozenGemeenteSlug(g.slug)
    navigate(`/${g.slug}/moties`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titel}</DialogTitle>
          <DialogDescription>
            {isLoading
              ? 'Gemeenten laden…'
              : `${gemeenten.length} gemeenten met openbare moties. Typ om te zoeken.`}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={zoekterm}
            onChange={(e) => setZoekterm(e.target.value)}
            placeholder="Bijvoorbeeld: Venlo"
            className="pl-9"
          />
        </div>

        <div className="max-h-80 overflow-y-auto">
          {gefilterd.length === 0 && !isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Geen gemeente gevonden voor “{zoekterm}”.
            </p>
          ) : (
            <ul className="divide-y">
              {gefilterd.map((g) => (
                <li key={g.slug}>
                  <button
                    type="button"
                    onClick={() => kies(g)}
                    className="flex w-full items-center justify-between gap-3 px-2 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="font-medium">{g.name}</span>
                      {g.slug === huidigeSlug && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                          huidig
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {g.aantal.toLocaleString('nl-NL')} moties
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default MunicipalityPicker
