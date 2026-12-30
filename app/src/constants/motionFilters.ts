/**
 * Gedeelde waarden voor de motiefilters.
 *
 * De database bevat twee soorten moties:
 *
 *  - het gemeentearchief, dat NotuBiz-achtige waarden schrijft:
 *    type "Motie" of "Amendement", status "Aangenomen", "Verworpen",
 *    "Ingetrokken" of "Onbekend";
 *  - de moties die burgers zelf via het platform indienen, met type
 *    "burgermotie", "raadsmotie" of "burgerinitiatief" en status
 *    "onbekend" of een van de werkstappen.
 *
 * De filters moeten beide soorten kunnen filteren. Daarom leiden we de
 * opties uit de data af in plaats van ze hard te coderen, en vergelijken
 * we hoofdletterongevoelig: het archief schrijft "Aangenomen", de app
 * "onbekend".
 */

/** De waarde die "geen filter" betekent. */
export const FILTER_ALL = 'all';

export const ALL_MOTION_TYPES_LABEL = 'Alle moties';
export const ALL_MOTION_STATUSES_LABEL = 'Alle statussen';
export const ALL_POLICY_FIELDS_LABEL = 'Alle beleidsvelden';

/** De typewaarden die het archief schrijft. */
export const ARCHIVE_MOTION_TYPES = ['Motie', 'Amendement'] as const;

/** De typewaarden die de app zelf schrijft. */
export const APP_MOTION_TYPES = ['burgermotie', 'raadsmotie', 'burgerinitiatief'] as const;

/**
 * De statuswaarden die het archief schrijft.
 *
 * "Niet in stemming gebracht" is een echte uitkomst: het college heeft de
 * motie overgenomen, waardoor er geen stemming plaatsvond. Dat is geen
 * "verworpen" en geen "onbekend", maar wel een afgeronde behandeling.
 */
export const ARCHIVE_MOTION_STATUSES = [
  'Onbekend',
  'Aangenomen',
  'Verworpen',
  'Ingetrokken',
  'Niet in stemming gebracht',
] as const;

/**
 * De werkstappen die het platform zelf gebruikt voor een ingediende motie.
 * Ze komen niet in het archief voor, maar een beheerder kan ze wel
 * handmatig zetten.
 */
export const APP_WORKFLOW_STATUSES = [
  'Concept',
  'Ingediend',
  'Lopend',
  'Op agenda',
  'Zoekt steun',
  'Quorum bereikt',
  'Akkoord',
  'Afgerond',
  'Geweigerd',
] as const;

export interface FilterOption {
  value: string;
  label: string;
}

/** De vorm van een motie zoals de filters hem nodig hebben. */
export interface FilterableMotion {
  type?: string | null;
  status?: string | null;
  category?: string | null;
}

/** Hoofdletterongevoelig, zonder spaties aan de randen. */
export function normaliseValue(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Vergelijkt een ruwe databasewaarde met een filterwaarde. De waarden
 * worden hoofdletterongevoelig vergeleken, zodat "aangenomen" en
 * "Aangenomen" hetzelfde zijn.
 */
export function matchesFilter(
  raw: string | null | undefined,
  filter: string | null | undefined,
): boolean {
  if (!filter || filter === FILTER_ALL) return true;
  return normaliseValue(raw) === normaliseValue(filter);
}

/** Een leesbare naam voor een ruwe waarde: "burgermotie" -> "Burgermotie". */
export function prettifyValue(value: string): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * De naam van het type dat bij de rol van het account hoort.
 *
 * Dit is dezelfde regel als de server hanteert: een burger dient een
 * burgermotie in, een raadslid of griffier een raadsmotie. De knoppen
 * in de navigatie en de voettekst gebruiken dezelfde naam, zodat de
 * site overal hetzelfde zegt.
 */
export function motionTypeForRole(
  userRole: string | null | undefined,
  isPrivileged = false,
): string {
  if (isPrivileged) return 'Burgermotie';
  const role = normaliseValue(userRole);
  if (role === 'raadslid' || role === 'griffier') return 'Raadsmotie';
  return 'Burgermotie';
}

/**
 * De leesbare naam van een motietype.
 *
 * De database schrijft de apptypes in kleine letters ("burgermotie") en
 * de archieftypes met een hoofdletter ("Motie", "Amendement"). Op de
 * site moet daar overal dezelfde naam staan, dus deze functie is de
 * enige plek die de vertaling doet.
 */
export function motionTypeLabel(type: string | null | undefined): string {
  const key = normaliseValue(type);
  if (key === 'burgermotie') return 'Burgermotie';
  if (key === 'raadsmotie') return 'Raadsmotie';
  if (key === 'burgerinitiatief') return 'Burgerinitiatief';
  if (key === 'motie') return 'Motie';
  if (key === 'amendement') return 'Amendement';
  return prettifyValue(type ?? '');
}

/**
 * Zet de opties voor een filter samen: eerst de canonieke waarden in
 * canonieke volgorde, daarna de waarden die alleen in de data voorkomen.
 * Dubbele waarden die alleen in spelling verschillen vallen samen.
 */
export function buildFilterOptions(
  fromData: string[],
  canonical: readonly string[],
): FilterOption[] {
  const spelling = new Map<string, string>();

  const add = (value: string | null | undefined) => {
    const trimmed = (value ?? '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!spelling.has(key)) spelling.set(key, trimmed);
  };

  canonical.forEach(add);
  fromData.forEach(add);

  return Array.from(spelling.values()).map((value) => ({
    value,
    label: prettifyValue(value),
  }));
}

/** De typeopties voor de filters. */
export function buildTypeOptions(motions: FilterableMotion[]): FilterOption[] {
  return buildFilterOptions(
    motions.map((m) => m.type ?? ''),
    [...ARCHIVE_MOTION_TYPES, ...APP_MOTION_TYPES],
  );
}

/** De statusopties voor de filters. */
export function buildStatusOptions(
  motions: FilterableMotion[],
  includeWorkflow = false,
): FilterOption[] {
  const canonical = includeWorkflow
    ? [...ARCHIVE_MOTION_STATUSES, ...APP_WORKFLOW_STATUSES]
    : [...ARCHIVE_MOTION_STATUSES];

  return buildFilterOptions(
    motions.map((m) => m.status ?? ''),
    canonical,
  );
}

/**
 * De typeopties voor de beheerder: alles wat de database kent, zodat een
 * bestaande motie altijd een herkenbare waarde in de rijselectie heeft.
 */
export function buildAdminTypeOptions(motions: FilterableMotion[]): FilterOption[] {
  return buildFilterOptions(
    motions.map((m) => m.type ?? ''),
    [...ARCHIVE_MOTION_TYPES, ...APP_MOTION_TYPES],
  );
}
