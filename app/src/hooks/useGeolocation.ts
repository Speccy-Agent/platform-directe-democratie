import { useCallback, useRef, useState } from 'react'

export type GeoStatus =
  | 'idle'
  | 'vraagt'
  | 'toegestaan'
  | 'geweigerd'
  | 'niet-beschikbaar'
  | 'time-out'
  | 'fout'

export interface GeoResult {
  status: GeoStatus
  lat: number | null
  lon: number | null
  /** Menselijke toelichting voor de interface. */
  bericht: string
}

const INITIAL: GeoResult = {
  status: 'idle',
  lat: null,
  lon: null,
  bericht: '',
}

/**
 * Vraagt de browser om de huidige positie.
 *
 * Privacy-ontwerpkeuzes:
 *  - de coördinaten worden NIET naar de server gestuurd. De hook geeft ze
 *    terug aan de aanroeper, die ze lokaal gebruikt om de dichtstbijzijnde
 *    gemeente te bepalen. Alleen de gekozen slug gaat naar de server;
 *  - `enableHighAccuracy` staat uit: gemeenteniveau volstaat, dus de
 *    browser hoeft geen GPS-precisie te vragen;
 *  - `maximumAge` van 10 minuten hergebruikt een recente positie, zodat
 *    we niet bij elke pagina-evaluatie opnieuw om toestemming vragen.
 *
 * De functie `vraagLocatie` is stabiel (geen dependencies), zodat een
 * useEffect hem veilig bij het laden van de pagina kan aanroepen zonder
 * een lus te maken.
 */
export const useGeolocation = () => {
  const [result, setResult] = useState<GeoResult>(INITIAL)
  const bezig = useRef(false)
  // De laatste uitkomst, zodat vraagLocatie geen dependency nodig heeft.
  const laatste = useRef<GeoResult>(INITIAL)

  const zet = useCallback((r: GeoResult) => {
    laatste.current = r
    setResult(r)
    return r
  }, [])

  const vraagLocatie = useCallback(async (): Promise<GeoResult> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return zet({
        status: 'niet-beschikbaar',
        lat: null,
        lon: null,
        bericht: 'Deze browser ondersteunt geen locatiebepaling.',
      })
    }

    if (bezig.current) return laatste.current
    bezig.current = true
    zet({ status: 'vraagt', lat: null, lon: null, bericht: 'Locatie ophalen…' })

    return new Promise<GeoResult>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          bezig.current = false
          resolve(
            zet({
              status: 'toegestaan',
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              bericht: '',
            })
          )
        },
        (err) => {
          bezig.current = false
          let res: GeoResult
          if (err.code === err.PERMISSION_DENIED) {
            res = {
              status: 'geweigerd',
              lat: null,
              lon: null,
              bericht:
                'Locatie is geweigerd. Je kunt je gemeente hieronder zelf kiezen.',
            }
          } else if (err.code === err.TIMEOUT) {
            res = {
              status: 'time-out',
              lat: null,
              lon: null,
              bericht:
                'De locatiebepaling duurde te lang. Je kunt je gemeente zelf kiezen.',
            }
          } else {
            res = {
              status: 'niet-beschikbaar',
              lat: null,
              lon: null,
              bericht:
                'Je locatie kon niet worden bepaald. Je kunt je gemeente zelf kiezen.',
            }
          }
          resolve(zet(res))
        },
        {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 10 * 60 * 1000,
        }
      )
    })
  }, [zet])

  return { ...result, vraagLocatie }
}
