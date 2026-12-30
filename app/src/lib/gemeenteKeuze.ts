import { useEffect, useState } from 'react'

/**
 * De gekozen gemeente: één opslagplek voor de hele app.
 *
 * Vóór deze module waren er twee sleutels: `comotie.gekozen_gemeente`
 * (navbar) en `comotie.locatie.gemeente` (locatie-autoselectie). Daardoor
 * kon de locatie-autoselectie de keuze in de navbar niet zichtbaar maken.
 * Beide sleutels worden nu door deze module beheerd: `comotie.gekozen_gemeente`
 * is de bron van waarheid, `comotie.locatie.gemeente` wordt alleen nog
 * gelezen (en gesynchroniseerd) zodat oude sessies niet breken.
 */
export const GEKOZEN_GEMEENTE_KEY = 'comotie.gekozen_gemeente'
export const LOCATIE_GEMEENTE_KEY = 'comotie.locatie.gemeente'

/** Event waarmee onderdelen elkaar op de hoogte brengen van een nieuwe keuze. */
export const GEMEENTE_GEKOZEN_EVENT = 'comotie:gemeente-gekozen'

/**
 * Leest de gekozen gemeente (slug). Leest de oude locatiesleutel mee als
 * er nog geen keuze is gemaakt.
 */
export const leesGekozenGemeenteSlug = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    return (
      window.localStorage.getItem(GEKOZEN_GEMEENTE_KEY) ||
      window.localStorage.getItem(LOCATIE_GEMEENTE_KEY) ||
      null
    )
  } catch {
    // Geen opslag beschikbaar (privacymodus).
    return null
  }
}

/**
 * Slaat de gekozen gemeente op en meldt de wijziging, zodat de navbar
 * (en elke andere selector) meteen meebeweegt.
 */
export const schrijfGekozenGemeenteSlug = (slug: string | null) => {
  if (typeof window === 'undefined') return
  try {
    if (slug) {
      window.localStorage.setItem(GEKOZEN_GEMEENTE_KEY, slug)
      // De oude sleutel meeschrijven, zodat een openstaande sessie uit
      // een vorige versie dezelfde gemeente blijft tonen.
      window.localStorage.setItem(LOCATIE_GEMEENTE_KEY, slug)
    } else {
      window.localStorage.removeItem(GEKOZEN_GEMEENTE_KEY)
      window.localStorage.removeItem(LOCATIE_GEMEENTE_KEY)
    }
  } catch {
    // Opslag mislukt; de keuze geldt dan alleen voor deze pagina.
  }
  window.dispatchEvent(
    new CustomEvent(GEMEENTE_GEKOZEN_EVENT, { detail: { slug } })
  )
}

/**
 * De huidige gemeentekeuze (slug), inclusief reactie op wijzigingen van
 * andere onderdelen (zoals de locatie-autoselectie).
 */
export const useGekozenGemeenteSlug = (): string | null => {
  const [slug, setSlug] = useState<string | null>(() => leesGekozenGemeenteSlug())

  useEffect(() => {
    const onWijziging = (e: Event) => {
      const detail = (e as CustomEvent<{ slug?: string | null }>).detail
      setSlug(detail && 'slug' in detail ? detail.slug ?? null : leesGekozenGemeenteSlug())
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === GEKOZEN_GEMEENTE_KEY || e.key === LOCATIE_GEMEENTE_KEY) {
        setSlug(leesGekozenGemeenteSlug())
      }
    }
    window.addEventListener(GEMEENTE_GEKOZEN_EVENT, onWijziging)
    window.addEventListener('storage', onStorage)
    setSlug(leesGekozenGemeenteSlug())
    return () => {
      window.removeEventListener(GEMEENTE_GEKOZEN_EVENT, onWijziging)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  return slug
}

/**
 * Normaliseert een gemeentenaam: kleine letters, zonder de prefix
 * "gemeente ". "Gemeente Venlo", "venlo" en "Venlo" worden zo hetzelfde.
 */
export const normaliseerGemeenteNaam = (naam?: string | null): string =>
  (naam || '')
    .trim()
    .toLowerCase()
    .replace(/^gemeente\s+/, '')
    .replace(/\s+/g, ' ')

/** Vergelijkt twee gemeentenamen, zonder het "gemeente "-voorvoegsel. */
export const zijnGemeentenGelijk = (a?: string | null, b?: string | null): boolean => {
  const x = normaliseerGemeenteNaam(a)
  const y = normaliseerGemeenteNaam(b)
  return !!x && x === y
}

/**
 * Zoekt de gemeente met deze naam in een lijst met `{ slug, name }`.
 *
 * De profielgemeente is een naam ("Venlo" of "Gemeente Venlo"); de
 * archieflijst gebruikt de canonieke naam en de slug. Vergelijken gaat
 * daarom case-insensitief en zonder het "gemeente "-voorvoegsel.
 */
export const matchGemeente = <T extends { slug: string; name: string }>(
  naam: string | null | undefined,
  items: T[]
): T | null => {
  const key = normaliseerGemeenteNaam(naam)
  if (!key) return null
  const slugKey = key.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return (
    items.find((i) => normaliseerGemeenteNaam(i.name) === key) ||
    items.find((i) => i.slug.toLowerCase() === slugKey) ||
    null
  )
}
