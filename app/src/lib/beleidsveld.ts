import { canonicaliseerBeleidsveld } from '@/constants/policyFields'

/**
 * Het beleidsveld van een motie bepalen uit de ruwe waarden die de
 * database kent.
 *
 * De waarde kan op verschillende plekken staan:
 *
 *   policy_field    de eigen kolom (die is er nog niet in de live database)
 *   beleidsveld     de kolom die het archief vult
 *   policy_fields   een JSON-array of komma-lijst met meerdere velden
 *   category        de platformcategorie, die in de praktijk het
 *                   hoofdbeleidsveld is
 *
 * We proberen ze in die volgorde en nemen het eerste waarde die naar een
 * canoniek beleidsveld vertaald kan worden. Lukt dat niets, dan geven we
 * de ruwe waarde terug: die is dan onbekend en hoort bij 'Overig'.
 */
export const beleidsveldUitWaarden = (
  waarden: Array<string | null | undefined>
): string => {
  const schoon = waarden.map((w) => (w || '').trim()).filter(Boolean)
  if (!schoon.length) return ''

  // Eerst de waarden die rechtstreeks een beleidsveld kunnen zijn.
  for (const waarde of schoon) {
    const canoniek = canonicaliseerBeleidsveld(waarde)
    if (canoniek) return canoniek
  }

  // Dan de lijstvormen: een JSON-array of een komma-gescheiden lijst.
  for (const waarde of schoon) {
    if (waarde.startsWith('[')) {
      try {
        const parsed = JSON.parse(waarde)
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const canoniek = canonicaliseerBeleidsveld(String(item ?? ''))
            if (canoniek) return canoniek
          }
        }
      } catch {
        // Geen geldige JSON; we vallen door naar de komma-lijst hieronder.
      }
    }
    for (const deel of waarde.split(',')) {
      const canoniek = canonicaliseerBeleidsveld(deel.trim())
      if (canoniek) return canoniek
    }
  }

  // Onbekend: de ruwe waarde teruggeven, zodat de gebruiker iets ziet.
  return schoon[0]
}
