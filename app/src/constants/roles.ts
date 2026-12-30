// Canonieke rollenlijst van de app.
//
// Eén plek die per rol vastlegt:
//   - de id (zoals die in profiles.user_role staat),
//   - de weergavenaam,
//   - de toelichting die de gebruiker te zien krijgt,
//   - of de gebruiker die rol zelf mag kiezen bij het aanmelden,
//   - of een beheerder die rol mag toewijzen,
//   - of de rol een partijnaam vereist,
//   - hoe de rol als badge getoond wordt.
//
// Zowel de keuzelijst in de aanmeld-stap (src/pages/Auth.tsx) als de
// validatie in die flow gebruiken deze tabel, zodat de keuzelijst en de
// validatie niet uit elkaar kunnen lopen. Dezelfde tabel voedt de
// profiel-badge, de beheerders-overzichten en het publieke profiel.

export type RoleId = 'burger' | 'raadslid' | 'griffier' | 'moderator' | 'admin';

export interface RoleDefinition {
  id: RoleId;
  /** Weergavenaam van de rol in de interface. */
  label: string;
  /** Toelichting die bij de keuze getoond wordt. */
  description: string;
  /** Mag de gebruiker dit accounttype bij het aanmelden zelf kiezen? */
  selectableAtSignup: boolean;
  /** Mag een beheerder dit accounttype toewijzen? */
  assignableByAdmin: boolean;
  /** Moet de gebruiker bij deze rol een partijnaam opgeven? */
  requiresPartyName: boolean;
  /** Badge-kleuren die bij deze rol horen (zoals gebruikt in UserBadge). */
  badgeClassName: string;
}

export const ROLES: Record<RoleId, RoleDefinition> = {
  burger: {
    id: 'burger',
    label: 'Burger',
    description: 'Ik wil meedoen aan de lokale democratie als inwoner.',
    selectableAtSignup: true,
    assignableByAdmin: true,
    requiresPartyName: false,
    badgeClassName: 'bg-gray-100 text-gray-800 border-gray-200',
  },
  raadslid: {
    id: 'raadslid',
    label: 'Raadslid',
    description: 'Ik vertegenwoordig een politieke partij in de gemeenteraad.',
    selectableAtSignup: true,
    assignableByAdmin: true,
    requiresPartyName: true,
    badgeClassName: 'bg-surface2 text-ink2 border-rule',
  },
  griffier: {
    id: 'griffier',
    label: 'Griffier',
    description: 'Ik ondersteun de gemeenteraad als griffier.',
    selectableAtSignup: true,
    assignableByAdmin: true,
    requiresPartyName: false,
    badgeClassName: 'bg-green-100 text-green-800 border-green-200',
  },
  moderator: {
    id: 'moderator',
    label: 'Moderator',
    description: 'Ik beheer de inhoud en de gebruikers van het platform.',
    selectableAtSignup: false,
    assignableByAdmin: true,
    requiresPartyName: false,
    badgeClassName: 'bg-purple-100 text-purple-800 border-purple-200',
  },
  admin: {
    id: 'admin',
    label: 'Admin',
    description: 'Ik beheer het platform als beheerder.',
    selectableAtSignup: false,
    assignableByAdmin: true,
    requiresPartyName: false,
    badgeClassName: 'bg-red-100 text-red-800 border-red-200',
  },
};

/** Alle rollen, in vaste volgorde. */
export const ROLE_LIST: RoleDefinition[] = [
  ROLES.burger,
  ROLES.raadslid,
  ROLES.griffier,
  ROLES.moderator,
  ROLES.admin,
];

/** De rollen die de gebruiker bij het aanmelden zelf mag kiezen. */
export const SIGNUP_ROLES: RoleDefinition[] = ROLE_LIST.filter(
  (role) => role.selectableAtSignup,
);

/** De rollen die een beheerder aan een gebruiker mag toewijzen. */
export const ADMIN_ASSIGNABLE_ROLES: RoleDefinition[] = ROLE_LIST.filter(
  (role) => role.assignableByAdmin,
);

/**
 * Rollen die een gebruiker bij het aanmelden zelf mag kiezen.
 *
 * De frontend stuurt de gekozen rol ongewijzigd mee in de signup-metadata
 * en probeert daarna het profiel met de server te laten overeenkomen
 * (zie src/lib/ensureAccountType.ts). Blokeert de server dat, dan wordt
 * dat gemeld in plaats van de rol stilzwijgend te vervangen.
 */
export const SELF_SERVICE_ROLES: RoleId[] = ['burger', 'raadslid', 'griffier'];

/**
 * Rollen die de API op dit moment accepteert als een gebruiker ze ZELF
 * kiest of zelf zet.
 *
 * Dit staat server-side in twee plekken en moet dus met de backend
 * meelopen:
 *   - api/src/auth.js           -> SELF_SERVICE_ROLES; ensureProfile() zet
 *                                  het profiel op basis van de signup-
 *                                  metadata en behoudt een geldige keuze;
 *   - api/src/authorization.js  -> een gebruiker mag zijn eigen user_role
 *                                  alleen op deze rollen zetten.
 *
 * 'griffier' staat er sinds kort bij: de rol is bestemd voor de griffier
 * van de gemeenteraad en de keuze mag niet meer stilzwijgend naar
 * 'burger' worden omgezet.
 */
export const API_SELF_SERVICE_ROLES: RoleId[] = ['burger', 'raadslid', 'griffier'];

/** Is dit een rol die de app kent? */
export function isKnownRole(value: unknown): value is RoleId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(ROLES, value)
  );
}

/** De roldefinitie, of null als de waarde onbekend is. */
export function getRoleDefinition(value: unknown): RoleDefinition | null {
  return isKnownRole(value) ? ROLES[value] : null;
}

/** De weergavenaam van een rol; onbekende waarden blijven zichtbaar. */
export function getRoleLabel(value: unknown): string {
  return getRoleDefinition(value)?.label ?? String(value ?? 'Onbekend');
}

/**
 * Zet de gekozen accounttype door naar het profiel.
 *
 * Dit is de frontend-tegenhanger van ensureProfile() in de API. Een gekozen
 * rol uit de tabel blijft ongewijzigd (dus ook 'griffier'); alleen een
 * waarde die de app niet kent valt terug op 'burger'.
 */
export function ensureProfileRole(value: unknown): RoleId {
  return isKnownRole(value) ? value : 'burger';
}
