import { FILTER_ALL } from '@/constants/motionFilters';

// De beleidsvelden van de site.
//
// Dit is de ENE lijst die de hele site gebruikt: de filterbalken, de
// kaarten, de detailpagina en het indienen-formulier. Eer waren er drie
// lijsten in het spel (de tien notubiz-velden van Breda, de twintig
// platformcategorieën en de type-lijst), waardoor dezelfde motie op
// verschillende pagina's een andere naam en een andere kleur kreeg.
//
// De eerste tien zijn de beleidsvelden die notubiz voor Breda levert. De
// vier extra's (sport, werk, onderwijs, economie) dekken de onderwerpen
// die Breda niet als apart veld voert, maar die in andere gemeenten wel
// een eigen beleid hebben.
//
// Let op: een motie kan op meerdere beleidsvelden staan. In de database
// is category het hoofdbeleidsveld (dat bepaalt de kleur) en policy_fields
// de volledige lijst.

export interface Beleidsveld {
  /** De naam zoals hij overal getoond wordt. */
  naam: string;
  /** De hoofdkleur: de balk bovenop de kaart en de kop van de pagina. */
  hex: string;
  /** De badge-klasse voor de kleine labels. */
  badge: string;
}

export const BELEIDSVELDEN: Beleidsveld[] = [
  {
    naam: 'Bestuur',
    hex: '#1F3B57',
    badge: 'bg-slate-200 text-slate-900',
  },
  {
    naam: 'Milieubeheer',
    hex: '#2F8F4E',
    badge: 'bg-emerald-100 text-emerald-900',
  },
  {
    naam: 'Bouwen en wonen',
    hex: '#B8622B',
    badge: 'bg-orange-100 text-orange-900',
  },
  {
    naam: 'Ruimtelijke ordening',
    hex: '#8A5A9E',
    badge: 'bg-violet-100 text-violet-900',
  },
  {
    naam: 'Cultuur en recreatie',
    hex: '#C43B7B',
    badge: 'bg-pink-100 text-pink-900',
  },
  {
    naam: 'Sport en vrije tijd',
    hex: '#00825C',
    badge: 'bg-teal-100 text-teal-900',
  },
  {
    naam: 'Zorg en welzijn',
    hex: '#D9534F',
    badge: 'bg-red-100 text-red-900',
  },
  {
    naam: 'Werk en inkomen',
    hex: '#0077C8',
    badge: 'bg-blue-100 text-blue-900',
  },
  {
    naam: 'Onderwijs en jeugd',
    hex: '#0096B8',
    badge: 'bg-cyan-100 text-cyan-900',
  },
  {
    naam: 'Economie en ondernemerschap',
    hex: '#005EA5',
    badge: 'bg-indigo-100 text-indigo-900',
  },
  {
    naam: 'Verkeer en vervoer',
    hex: '#E08A1E',
    badge: 'bg-amber-100 text-amber-900',
  },
  {
    naam: 'Planning en control',
    hex: '#2E7BB8',
    badge: 'bg-sky-100 text-sky-900',
  },
  {
    naam: 'Openbare orde en veiligheid',
    hex: '#5C6F82',
    badge: 'bg-slate-100 text-slate-700',
  },
  {
    naam: 'Gemeentelijke belastingen',
    hex: '#7C9A32',
    badge: 'bg-lime-100 text-lime-900',
  },
];

/** Het laatste vangnet: een motie waarvan het onderwerp onbekend is. */
export const OVERIG = 'Overig';

export const BELEIDSVELD_NAMEN: string[] = BELEIDSVELDEN.map((v) => v.naam);

/**
 * De namenlijst zoals die sinds de eerste versie heette. Wordt gebruikt
 * door het indienen-formulier, de bewerk-dialog en de CSV-validatie.
 */
export const POLICY_FIELDS: string[] = BELEIDSVELD_NAMEN;

export type PolicyField = string;

const BY_NAAM = new Map(BELEIDSVELDEN.map((v) => [v.naam.toLowerCase(), v]));

/**
 * De aliaslijst: alle schrijfwijzen die ooit in de database hebben
 * gestaan, met het beleidsveld waar ze nu toe horen.
 *
 * De eerste tien zijn de notubiz-velden van Breda; de tweede helft komt
 * uit het archief van andere gemeenten, dat per gemeente eigen
 * commissienamen gebruikt ("OMGEVING", "Commissie Ruimte en Verkeer",
 * "ROB"). Zonder deze lijst zou de helft van het archief op een grijze
 * kaart belanden.
 */
export const BELEIDSVELD_ALIASEN: Record<string, string> = {
  // Notubiz-velden van Breda (de canonieke namen zelf).
  'bestuur': 'Bestuur',
  'milieubeheer': 'Milieubeheer',
  'bouwen en wonen': 'Bouwen en wonen',
  'ruimtelijke ordening': 'Ruimtelijke ordening',
  'cultuur en recreatie': 'Cultuur en recreatie',
  'zorg en welzijn': 'Zorg en welzijn',
  'verkeer en vervoer': 'Verkeer en vervoer',
  'planning en control': 'Planning en control',
  'openbare orde en veiligheid': 'Openbare orde en veiligheid',
  'gemeentelijke belastingen': 'Gemeentelijke belastingen',

  // De platformcategorieën uit de eerdere inrichting.
  'milieu, klimaat & duurzaamheid': 'Milieubeheer',
  'milieu & natuur': 'Milieubeheer',
  'afval & reiniging': 'Milieubeheer',
  'energie & waterbeheer': 'Milieubeheer',
  'openbare ruimte & groenbeheer': 'Milieubeheer',
  'ruimtelijke ordening & wonen': 'Ruimtelijke ordening',
  'wonen & bouwen': 'Bouwen en wonen',
  'verkeer & vervoer': 'Verkeer en vervoer',
  'economie & ondernemerschap': 'Economie en ondernemerschap',
  'economie & werk': 'Economie en ondernemerschap',
  'werk & inkomen': 'Werk en inkomen',
  'onderwijs & jeugd': 'Onderwijs en jeugd',
  'onderwijs': 'Onderwijs en jeugd',
  'zorg, wmo & welzijn': 'Zorg en welzijn',
  'zorg & welzijn': 'Zorg en welzijn',
  'sport & recreatie': 'Sport en vrije tijd',
  'sport & cultuur': 'Cultuur en recreatie',
  'cultuur, erfgoed & evenementen': 'Cultuur en recreatie',
  'toerisme & stadspromotie': 'Cultuur en recreatie',
  'veiligheid & handhaving': 'Openbare orde en veiligheid',
  'veiligheid': 'Openbare orde en veiligheid',
  'bestuur & beleid': 'Bestuur',
  'participatie & burgerzaken': 'Bestuur',
  'digitalisering & innovatie': 'Bestuur',
  'financiën & begroting': 'Planning en control',
  'inclusie & diversiteit': 'Zorg en welzijn',

  // Commissienamen uit het archief van andere gemeenten.
  'omgeving': 'Milieubeheer',
  'mo': 'Milieubeheer',
  'groenbeheer & biodiversiteit': 'Milieubeheer',
  'fysieke leefomgeving': 'Milieubeheer',
  'sociaal': 'Zorg en welzijn',
  'so': 'Zorg en welzijn',
  'wgz': 'Werk en inkomen',
  'cws/welzijn/beleid': 'Zorg en welzijn',
  'bedrijvigheid': 'Economie en ondernemerschap',
  'ez': 'Economie en ondernemerschap',
  'rob': 'Ruimtelijke ordening',
  'commissie ruimte en verkeer': 'Ruimtelijke ordening',
  'orv': 'Verkeer en vervoer',
  'fes': 'Planning en control',
  'fib': 'Planning en control',
  'bz': 'Planning en control',
  'commissie economie, financiën en bestuur': 'Economie en ondernemerschap',
  'commissie sociaal domein en wonen': 'Zorg en welzijn',
  'commissie algemeen': 'Bestuur',
  'raadscommissie onderwijs en samenleving': 'Onderwijs en jeugd',
  'raadscommissie werk en middelen': 'Werk en inkomen',
  'oov': 'Openbare orde en veiligheid',
  'bo': 'Bouwen en wonen',
  'st': 'Sport en vrije tijd',
  'samenleving': 'Cultuur en recreatie',
};

/**
 * Zet een ruwe waarde om naar het beleidsveld waar hij bij hoort.
 *
 * Onbekende waarden geven '' terug: de caller bepaalt dan zelf wat er
 * gebeurt (het type motie als noodcategorie, of het veld leeg laten).
 */
export function canonicaliseerBeleidsveld(waarde: string | null | undefined): string {
  const trimmed = (waarde || '').trim();
  if (!trimmed) return '';
  const key = trimmed.toLowerCase();
  if (BELEIDSVELD_ALIASEN[key]) return BELEIDSVELD_ALIASEN[key];
  if (BY_NAAM.has(key)) return BY_NAAM.get(key)!.naam;
  return '';
}

/** Is dit een beleidsveld dat op de site bestaat? */
export function isBeleidsveld(waarde: string | null | undefined): boolean {
  return canonicaliseerBeleidsveld(waarde) !== '';
}

// Filteropties voor de motiespagina. De eerste optie is de lege
// standaard; de waarde is dezelfde sentinel ("all") die de andere
// filters gebruiken, zodat "geen filter" overal hetzelfde betekent.
export const POLICY_FIELD_FILTER_OPTIONS = [
  { value: FILTER_ALL, label: 'Alle beleidsvelden' },
  ...BELEIDSVELDEN.map((veld) => ({ value: veld.naam, label: veld.naam })),
  // Het laatste vangnet: een motie waarvan het onderwerp onbekend is.
  { value: OVERIG, label: OVERIG },
];

/**
 * De hoofdkleur per beleidsveld. Gebruikt voor de balk bovenop de
 * motiekaart en voor de kop van de detailpagina.
 */
export const POLICY_FIELD_HEX: Record<string, string> = Object.fromEntries(
  BELEIDSVELDEN.map((veld) => [veld.naam, veld.hex]),
);

/**
 * Badge-kleuren (tailwind) per beleidsveld, voor de kleine labels.
 */
export const POLICY_FIELD_BADGE: Record<string, string> = Object.fromEntries(
  BELEIDSVELDEN.map((veld) => [veld.naam, veld.badge]),
);

/**
 * Kleur voor een beleidsveld of platformcategorie; onbekende velden krijgen
 * een neutrale kleur.
 */
export function policyFieldColor(field: string | null | undefined): string {
  if (!field) return '#6B7280';
  const trimmed = field.trim();
  if (!trimmed) return '#6B7280';

  const direct = POLICY_FIELD_HEX[trimmed];
  if (direct) return direct;

  const canonical = canonicaliseerBeleidsveld(trimmed);
  if (canonical) return POLICY_FIELD_HEX[canonical];

  // Het type motie is bij het archief de categorie; elk type heeft een kleur.
  const typeKleur = MOTION_TYPE_COLORS[trimmed] ?? MOTION_TYPE_COLORS[Object.keys(MOTION_TYPE_COLORS).find((n) => n.toLowerCase() === trimmed.toLowerCase()) ?? ''];
  if (typeKleur) return typeKleur;

  // Laatste poging: herken het onderwerp aan de hand van trefwoorden, zodat
  // ook een commissienaam of portefeuillehouder een passende kleur krijgt.
  for (const [patroon, hex] of CATEGORY_TREFWOORDEN) {
    if (patroon.test(trimmed)) return hex;
  }

  return '#6B7280';
}

/**
 * Tekstkleur die leesbaar blijft op een gekleurde achtergrond: donkere
 * kleuren krijgen witte tekst, lichte kleuren donkere tekst.
 */
export function readableTextColor(hex: string): string {
  const waarde = String(hex || '').replace('#', '')
  if (waarde.length !== 6) return '#ffffff'
  const kanaal = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  const r = kanaal(parseInt(waarde.slice(0, 2), 16) / 255)
  const g = kanaal(parseInt(waarde.slice(2, 4), 16) / 255)
  const b = kanaal(parseInt(waarde.slice(4, 6), 16) / 255)
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.35 ? '#1F2937' : '#ffffff'
}

/**
 * Herkent een categorie op trefwoorden. Het archief bevat geen eenduidig
 * beleidsveld: sommige gemeenten noemen hun commissie, andere hun
 * portefeuillehouder. Met deze woordenlijst krijgt zo'n naam toch de kleur
 * die bij het onderwerp hoort.
 */
const CATEGORY_TREFWOORDEN: Array<[RegExp, string]> = [
  [/verkeer|mobiliteit|transport/i, '#E08A1E'],
  [/sociaal|zorg|welzijn|volksgezondheid/i, '#00A1A7'],
  [/bouwen|wonen|volkshuisvesting/i, '#B8622B'],
  [/omgeving|milieu|klimaat|duurzaam|groen|natuur|water|afval/i, '#00825C'],
  [/economie|bedrijvig|financ|ondernem|werk|inkomen/i, '#005EA5'],
  [/bestuur|bestuurlijk|governance|participatie/i, '#1F3B57'],
  [/cultuur|sport|recreatie|erfgoed|vrije tijd/i, '#2E8540'],
  [/onderwijs|jeugd|school/i, '#0096B8'],
  [/veiligheid|handhaving|openbare orde|politie/i, '#4B8749'],
  [/energie/i, '#99ADC8'],
  [/ruimte|planning|verordening/i, '#8A5A9E'],
  [/belasting/i, '#7C9A32'],
]

/**
 * De kleur per soort motie. Het archief heeft geen beleidsveld, maar wel het
 * type motie; dat type is de categorie waarop de kaart dan kleurt.
 */
export const MOTION_TYPE_COLORS: Record<string, string> = {
  'Motie': '#005EA5',
  'Amendement': '#7C9A32',
  'Advies': '#0096B8',
  'Toezegging': '#4D3C77',
  'Stemming': '#4E8098',
  'Interpellatie': '#E08A1E',
  'Vreemd': '#6B7280',
  'Burgerinitiatief': '#C43B7B',
}

/**
 * Zet de verschillende schrijfwijzen van een motietype om naar één naam.
 * Het archief kent "Motie", "Moties" en "MOTIE", en "Amendement" en
 * "Amendementen".
 */
export function normaliseMotionType(type: string | null | undefined): string {
  const ruw = (type || '').trim();
  const t = ruw.toLowerCase();
  if (!t) return '';
  if (t.includes('burgerinitiatief')) return 'Burgerinitiatief';
  if (t.includes('amendement')) return 'Amendement';
  if (t.includes('advies')) return 'Advies';
  if (t.includes('toezegging')) return 'Toezegging';
  if (t.includes('interpellatie')) return 'Interpellatie';
  if (t.includes('stemming')) return 'Stemming';
  if (t.includes('vreemd')) return 'Vreemd';
  if (t.includes('motie')) return 'Motie';
  return ruw;
}

/**
 * De categorie van een motie, met de kleur die erbij hoort.
 *
 * De voorkeur gaat naar het beleidsveld (als dat bekend is) en anders naar
 * het type motie. Zo kleurt elke kaart en elke detailkop naar de categorie
 * die de data daadwerkelijk kent.
 */
export function motieCategorie(opts: {
  beleidsveld?: string | null;
  motionType?: string | null;
}): { naam: string; kleur: string } {
  const beleidsveld = canonicaliseerBeleidsveld(opts.beleidsveld);
  if (beleidsveld) {
    return { naam: beleidsveld, kleur: POLICY_FIELD_HEX[beleidsveld] };
  }
  const type = normaliseMotionType(opts.motionType);
  if (type) {
    return { naam: type, kleur: MOTION_TYPE_COLORS[type] ?? '#4E8098' };
  }
  return { naam: OVERIG, kleur: '#6B7280' };
}

/** Badge-klasse voor een beleidsveld. */
export function policyFieldBadge(field: string | null | undefined): string {
  const canonical = canonicaliseerBeleidsveld(field);
  if (canonical) return POLICY_FIELD_BADGE[canonical];
  return 'bg-gray-100 text-gray-700';
}

/**
 * De status van een motie heeft een eigen kleur: groen als de raad de
 * motie heeft aangenomen, rood als de motie is verworpen, oranje als de
 * motie is ingetrokken.
 */
export const STATUS_COLORS: Record<string, string> = {
  'Aangenomen': '#16A34A',
  'Verworpen': '#DC2626',
  'Ingetrokken': '#D97706',
  'Staking van stemmen': '#64748B',
  'Niet in stemming gebracht': '#7C3AED',
  'Onbekend': '#9CA3AF'
};

/** Tailwind-klasse voor de statusbadge op de motiekaart. */
export const STATUS_BADGE_CLASSES: Record<string, string> = {
  'Aangenomen': 'bg-green-600 text-white',
  'Verworpen': 'bg-red-600 text-white',
  'Ingetrokken': 'bg-amber-600 text-white',
  'Staking van stemmen': 'bg-slate-600 text-white',
  'Niet in stemming gebracht': 'bg-violet-600 text-white',
  'Onbekend': 'bg-gray-500 text-white'
};

/** Het archief gebruikt "aangenomen" en "Aangenomen" door elkaar. */
const normaliseStatus = (status: string): string => {
  const trimmed = status.trim().toLowerCase()
  if (!trimmed) return ''
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
};

export function statusColor(status: string | null | undefined): string {
  if (!status) return '#9CA3AF';
  return (
    STATUS_COLORS[status] ??
    STATUS_COLORS[normaliseStatus(status)] ??
    '#9CA3AF'
  );
}

export function statusBadgeClass(status: string | null | undefined): string {
  if (!status) return 'bg-gray-500 text-white';
  return (
    STATUS_BADGE_CLASSES[status] ??
    STATUS_BADGE_CLASSES[normaliseStatus(status)] ??
    'bg-gray-500 text-white'
  );
}
