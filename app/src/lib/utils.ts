import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * De datum van een motie zoals de lijst hem toont en sorteert.
 *
 * Een platformmotie heeft een indieningsdatum (`submission_date`). Die
 * valt terug op `created_at` als het veld leeg is. We geven alleen het
 * datumdeel terug (JJJJ-MM-DD), zodat sorteren op tekst hetzelfde doet
 * als sorteren op datum en de kaart geen tijdzone-verschuiving toont.
 */
export function motieDatum(motion: {
  submission_date?: string | null
  created_at?: string | null
}): string {
  const waarde = motion.submission_date || motion.created_at || ''
  return waarde ? String(waarde).slice(0, 10) : ''
}

/**
 * Haalt HTML-tags uit een tekst.
 *
 * NotuBiz levert de kolom `toelichting` als HTML-fragmenten, bijvoorbeeld
 * "<p>34:3</p>\n<p>Motie vreemd</p>". Zonder strippen toont de pagina
 * die tags letterlijk. We tonen de tekst als platte tekst: de inhoud is
 * kort, en de tags voegen niets toe.
 *
 * `<br>` en `</p>` worden eerst een regeleinde, zodat de alinea's
 * behouden blijven.
 */
export function stripHtml(value: string | null | undefined): string {
  if (!value) return ""
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/**
 * De lengte van de description in de meta-tag en van de description in
 * de structured data. De afkap gebeurt op een woordgrens, dus het
 * afkappingsteken telt mee in deze limiet.
 *
 * De api (api/src/seo.js) hanteert dezelfde limieten. De server en de
 * client moeten dezelfde string opleveren, anders wisselt de
 * description tussen het server-antwoord en de Helmet-tag.
 */
export const MAX_TEKEN_DESCRIPTION = 155
export const MAX_TEKEN_STRUCTURED = 300

/**
 * De kop waaronder de burger-versie de kern vat.
 *
 * De burger-versie is in bulk gegenereerd en begint vrijwel altijd met
 * deze kop; de alinea eronder vat in één of twee zinnen samen wat de
 * motie wil bereiken. Die alinea is veel bruikbaarder als description
 * dan de OCR-tekst van het originele document, die bij veel moties met
 * rommel begint.
 */
const BURGER_KOP = 'INHETKORT'

/**
 * De koppen die na "IN HET KORT" kunnen volgen.
 *
 * De burger-versie is in deze volgorde opgebouwd: "IN HET KORT",
 * "WAT DE MOTIE VRAAGT" en "VOOR BURGERS". Slaat het model de lege regel
 * tussen twee koppen over, dan zou de eerste alinea doorlopen tot de
 * bulletlijst. Daarom stopt de alinea ook bij zo'n kop.
 */
const BURGER_SECTIES = ['WATDEMOTIEVRAAGT', 'VOORBURGERS']

/**
 * De eerste alinea van de burger-versie.
 *
 * Dat is de tekst na de kop "IN HET KORT", tot de eerste lege regel.
 * Lege regels direct na de kop worden overgeslagen; de eerste echte
 * lege regel daarna sluit de alinea af. De alinea stopt ook bij de
 * volgende kop ("WAT DE MOTIE VRAAGT", "VOOR BURGERS"), voor het geval
 * dat daar een lege regel ontbreekt.
 *
 * Wordt de kop niet herkend, dan valt de functie terug op de eerste
 * alinea van de hele tekst. Dat komt bij een handvol moties voor, en
 * is beter dan niets: de burger-versie is in elk geval leesbaarder
 * dan de OCR-tekst.
 */
export function eersteBurgerAlinea(
  waarde: string | null | undefined,
): string {
  const tekst = String(waarde ?? '')
  if (!tekst.trim()) return ''

  const regels = tekst.split(/\r?\n/)
  // De kop staat op een eigen regel. De opmaak verschilt per generatie,
  // dus we vergelijken alleen de letters: "IN HET KORT", "in het kort" en
  // "**IN HET KORT:**" worden allemaal herkend.
  const isKop = (regel: string) =>
    regel.replace(/[^a-z]/gi, '').toUpperCase() === BURGER_KOP
  const kopIndex = regels.findIndex(isKop)
  const start = kopIndex === -1 ? 0 : kopIndex + 1

  const alinea: string[] = []
  for (let i = start; i < regels.length; i++) {
    const regel = regels[i].trim()
    if (!regel) {
      // De eerste lege regel na de tekst sluit de alinea af.
      if (alinea.length) break
      continue
    }
    // De volgende kop begint een nieuwe sectie, ook zonder lege regel.
    const letters = regel.replace(/[^a-z]/gi, '').toUpperCase()
    if (alinea.length && BURGER_SECTIES.includes(letters)) break
    alinea.push(regel)
  }
  return alinea.join(' ').replace(/\s+/g, ' ').trim()
}

/**
 * Kapt een tekst af op een woordgrens en zet er een afkappingsteken achter.
 *
 * Een kale `slice(0, 155)` breekt woorden doormidden. In een
 * meta-description levert dat woorden als "natuurreservaat dat ook recrea" op,
 * wat er onafgebroken uitziet. Op een woordgrens afkappen levert een
 * afgebroken maar leesbaar zinfragment op.
 *
 * De witruimte wordt ondertussen samengeperst tot spaties: een
 * description is één regel, en regeleindes uit het document of de
 * toelichting horen daar niet in.
 *
 * De lengte van het resultaat is nooit langer dan `max`, want het
 * afkappingsteken neemt één teken in.
 */
export function afkappenOpWoordgrens(
  waarde: string | null | undefined,
  max: number,
): string {
  const schoon = String(waarde ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!schoon) return ''
  if (schoon.length <= max) return schoon

  // Eén teken ruimte voor het afkappingsteken.
  const stuk = schoon.slice(0, Math.max(1, max - 1))
  const spatie = stuk.lastIndexOf(' ')
  const basis = spatie > 0 ? stuk.slice(0, spatie) : stuk
  return `${basis.replace(/[\s.,;:!?()\-]+$/, '')}…`
}

/**
 * Kiest de bron van de description van een gemeentelijke motie.
 *
 * De volgorde is:
 *
 *   1. de toelichting, tenzij die woordelijk gelijk is aan de titel;
 *   2. anders de eerste alinea van de burger-versie, tenzij die
 *      woordelijk gelijk is aan de titel;
 *   3. anders de documenttekst;
 *   4. anders niets: de caller vult dan de algemene valbtekst in.
 *
 * Reden voor deze volgorde: bij ruim 51.000 moties is de toelichting
 * leeg, en begint de documenttekst met OCR-rommel. De burger-versie is
 * in gewone taal geschreven en dus de beste korte samenvatting.
 *
 * De teksten die hier binnenkomen zijn al HTML-vrij gemaakt (de server
 * doet dat met `stripHtml`, de client doet dat in de hook). Deze
 * functie doet daarom geen HTML-stripping meer; wel vergelijkt zij de
 * teksten met de titel, zodat een toelichting die de titel herhaalt
 * wordt overgeslagen.
 *
 * Let op: de api (api/src/seo.js) heeft een identieke kopie van deze
 * functie. De server en de client moeten dezelfde string opleveren,
 * anders wisselt de description tussen het server-antwoord en de
 * Helmet-tag.
 */
export function kiesBeschrijvingsbron({
  toelichting,
  titel,
  burgerVersie,
  documentTekst,
}: {
  toelichting?: string | null
  titel?: string | null
  burgerVersie?: string | null
  documentTekst?: string | null
}): string {
  const toelichtingTekst = String(toelichting ?? '').trim()
  if (toelichtingTekst && !isZelfdeTekst(toelichtingTekst, titel)) {
    return toelichtingTekst
  }

  const alinea = eersteBurgerAlinea(burgerVersie)
  if (alinea && !isZelfdeTekst(alinea, titel)) {
    return alinea
  }

  return String(documentTekst ?? '')
}

/**
 * De description van een platformmotie.
 *
 * De server (api/src/seo.js, platformMetadata) en deze client moeten
 * dezelfde string opleveren, anders wisselt de description tussen het
 * server-antwoord en de Helmet-tag. Beide gebruiken daarom dezelfde
 * opbouw en dezelfde afkapregel.
 *
 * De vaste tekst aan het eind ("Motie in X. Bekijk details...") blijft
 * altijd staan; de korte samenvatting krijgt de ruimte die binnen
 * `max` overblijft. Zo verdwijnen bij een lange samenvatting de
 * oproepen tot actie niet uit de description.
 */
export function platformBeschrijving({
  korteSamenvatting,
  soort,
  gemeente,
  max = MAX_TEKEN_DESCRIPTION,
}: {
  korteSamenvatting?: string | null
  soort: string
  gemeente?: string | null
  max?: number
}): string {
  const samenvatting = String(korteSamenvatting ?? '').trim()
  const staart = `${soort} in ${
    gemeente || 'Nederland'
  }. Bekijk details, stem en participeer in de lokale democratie.`
  if (!samenvatting) return staart

  // De samenvatting, het koppelteken en de vaste tekst moeten samen
  // binnen `max` tekens passen.
  const ruimte = max - staart.length - 3
  if (ruimte <= 0) return staart
  return `${afkappenOpWoordgrens(samenvatting, ruimte)} - ${staart}`
}

/**
 * Vergelijkt twee teksten op inhoud.
 *
 * Sommige gemeenten zetten de volledige belofte ("Wethouder X zegt toe
 * in de brief aan ...") zowel in de titel als in de toelichting. De
 * teksten zijn dan niet byte-voor-byte gelijk, maar wel dezelfde tekst.
 *
 * De normalisatie is bewust mild: HTML wordt gestript, alle witruimte
 * (ook regeleindes en tabs) wordt tot één spatie samengeperst, het
 * begin en einde verdwijnen en de vergelijking is hoofdletterongevoelig.
 * Interpunctie blijft staan: "zegt toe" en "zegt toe!" zijn niet het
 *zelfde, maar "zegt  toe" en "zegt toe" wel.
 */
export function isZelfdeTekst(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const normaliseer = (waarde: string | null | undefined) =>
    stripHtml(waarde ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()

  const eerste = normaliseer(a)
  const tweede = normaliseer(b)
  if (!eerste || !tweede) return false
  return eerste === tweede
}
