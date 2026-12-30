import React, { useMemo, useState } from 'react'
import { useMunicipalities, resolveMunicipalityName } from '@/hooks/useMunicipalities'
import { useGemeenteArchief } from '@/hooks/useGemeenteArchief'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'

interface MunicipalitySelectProps {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  /**
   * Welke lijst van gemeenten te tonen.
   *
   * - 'alle'     : alle Nederlandse gemeenten (353). Gebruik dit in het
   *                profielformulier en op de beheerderspagina, zodat een
   *                bestaand profiel zijn gemeente kan behouden.
   * - 'archief'  : alleen de gemeenten waarvoor er moties in het archief
   *                staan. Gebruik dit bij aanmelden, anders kiest iemand
   *                een gemeente zonder moties en ziet diegene na de
   *                registratie een lege lijst.
   */
  lijst?: 'alle' | 'archief'
}

const MunicipalitySelect = ({
  value,
  onValueChange,
  placeholder = "Selecteer gemeente",
  disabled = false,
  lijst = 'alle',
}: MunicipalitySelectProps) => {
  const { municipalities, loading, error } = useMunicipalities()
  const { data: archief = [], isLoading: archiefLaden, error: archiefFout } = useGemeenteArchief()
  const [searchQuery, setSearchQuery] = useState('')

  // De archieflijst heeft alleen gemeenten met moties; de volledige lijst
  // komt uit de RPC met alle Nederlandse gemeenten.
  const bron = useMemo(
    () => (lijst === 'archief' ? archief : municipalities),
    [lijst, archief, municipalities]
  )

  const filteredMunicipalities = bron.filter(municipality =>
    municipality.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // De waarde kan nog een slug of een oude (afwijkende) naam zijn.
  // We tonen en geven altijd de canonieke naam terug.
  const canonicalValue = resolveMunicipalityName(value, bron)

  const handleValueChange = (nextValue: string) => {
    onValueChange(resolveMunicipalityName(nextValue, bron) || nextValue)
  }

  const laden = lijst === 'archief' ? archiefLaden : loading
  const fout = lijst === 'archief' ? archiefFout : error

  if (laden) {
    return <Skeleton className="h-10 w-full" />
  }

  if (fout) {
    return (
      <div className="text-sm text-red-600 p-2 border border-red-200 rounded">
        Fout bij laden gemeenten: {fout instanceof Error ? fout.message : String(fout)}
      </div>
    )
  }

  return (
    <Select value={canonicalValue} onValueChange={handleValueChange} disabled={disabled}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-60">
        <div className="p-2 border-b">
          <Input
            placeholder="Zoek gemeente..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8"
          />
        </div>
        <div className="max-h-48 overflow-y-auto">
          {filteredMunicipalities.map((municipality) => (
            <SelectItem key={municipality.slug || municipality.name} value={municipality.name}>
              {municipality.name}
            </SelectItem>
          ))}
          {filteredMunicipalities.length === 0 && searchQuery && (
            <div className="p-2 text-sm text-muted-foreground text-center">
              Geen gemeenten gevonden voor "{searchQuery}"
            </div>
          )}
        </div>
      </SelectContent>
    </Select>
  )
}

export default MunicipalitySelect
