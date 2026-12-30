// Reconciliatie van het gekozen accounttype met het profiel.
//
// De gebruiker kiest bij het aanmelden een accounttype (burger, raadslid of
// griffier). Die keuze gaat mee in de signup-metadata. De API maakt daarop
// het profiel aan (ensureProfile in api/src/auth.js) en bepaalt server-side
// de rechten.
//
// De API zet in ensureProfile() vandaag ELKE rol behalve 'raadslid' om naar
// 'burger' - dus ook 'griffier'. Deze module is de frontend-tegenhanger van
// ensureProfile(): de gekozen rol blijft ongewijzigd en de rol in het
// profiel wordt met de keuze in overeenstemming gebracht.
//
// Belangrijk:
//   - de server blijft leidend; weigert die de rol, dan melden we dat en
//     laten we de rol ongemoeid (nooit stilzwijgend vervangen);
//   - we strijden nooit tegen een beheerder die bewust een rol gezet heeft:
//     we herstellen alleen het geval waarin de server de signup-keuze naar
//     de standaardrol 'burger' heeft omgezet;
//   - de gewenste rol blijft bewaard, zodat hij bij een volgende login
//     opnieuw kan worden toegepast zodra de backend hem accepteert.

import { supabase } from '@/integrations/comotie-api/client'
import {
  SELF_SERVICE_ROLES,
  ensureProfileRole,
  getRoleLabel,
  isKnownRole,
  type RoleId,
} from '@/constants/roles'

export type AccountTypeSyncStatus =
  /** De rol in het profiel klopt met de keuze. */
  | 'in_sync'
  /** De server weigerde de rol; een beheerder moet hem toewijzen. */
  | 'rejected'
  /** Er is geen profiel of geen bruikbare metadata. */
  | 'not_applicable';

export interface AccountTypeSyncResult {
  status: AccountTypeSyncStatus;
  /** De rol die de gebruiker heeft gekozen. */
  desired: RoleId;
  /** De rol die nu in het profiel staat. */
  current: string | null;
  /** Toelichting voor de gebruiker. */
  message?: string;
  /** De ruwe servermelding (voor logging). */
  serverMessage?: string;
}

/** De standaardrol die de API kiest als de signup-keuze niet wordt gevolgd. */
const DEFAULT_ROLE: RoleId = 'burger';

const PENDING_KEY = 'comotie.pending-account-type';
const WARNED_KEY = 'comotie.account-type-warned';

/** Het accounttype dat de gebruiker bij het aanmelden heeft gekozen. */
export function getChosenAccountType(metadata: unknown): RoleId | null {
  const raw =
    metadata && typeof metadata === 'object'
      ? (metadata as { user_role?: unknown }).user_role
      : undefined;
  return isKnownRole(raw) ? raw : null;
}

/** Bewaar de gewenste rol, zodat we hem later opnieuw kunnen toepassen. */
export function rememberPendingAccountType(userId: string, role: RoleId): void {
  try {
    localStorage.setItem(`${PENDING_KEY}.${userId}`, role);
  } catch {
    /* localStorage kan niet beschikbaar zijn (privé modus) */
  }
}

/** De bewaarde rol, als die er nog is. */
export function getPendingAccountType(userId: string): RoleId | null {
  try {
    const raw = localStorage.getItem(`${PENDING_KEY}.${userId}`);
    return isKnownRole(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Verwijder de bewaarde rol. */
export function clearPendingAccountType(userId: string): void {
  try {
    localStorage.removeItem(`${PENDING_KEY}.${userId}`);
  } catch {
    /* niets te doen */
  }
}

/** Heeft de gebruiker deze melding al gezien? */
export function hasWarnedAboutAccountType(userId: string): boolean {
  try {
    return localStorage.getItem(`${WARNED_KEY}.${userId}`) === '1';
  } catch {
    return false;
  }
}

/** Onthoud dat de gebruiker deze melding heeft gezien. */
export function markWarnedAboutAccountType(userId: string): void {
  try {
    localStorage.setItem(`${WARNED_KEY}.${userId}`, '1');
  } catch {
    /* niets te doen */
  }
}

/**
 * Zet het accounttype van het profiel gelijk aan de gekozen accounttype.
 *
 * Alleen rollen die de gebruiker zelf mag kiezen worden hier verwerkt, en
 * alleen als het profiel nog op de standaardrol staat (dus als de server de
 * signup-keuze heeft overschreven). Bij een weigering van de server krijgt
 * de aanroeper de servermelding terug, zodat die aan de gebruiker getoond kan
 * worden.
 */
export async function ensureAccountType(
  userId: string,
  metadata: unknown,
  currentRole: string | null
): Promise<AccountTypeSyncResult> {
  const desired =
    getChosenAccountType(metadata) ?? getPendingAccountType(userId);

  if (!desired || !SELF_SERVICE_ROLES.includes(desired)) {
    return {
      status: 'not_applicable',
      desired: ensureProfileRole(desired),
      current: currentRole ?? null,
    };
  }

  if (currentRole === desired) {
    clearPendingAccountType(userId);
    return { status: 'in_sync', desired, current: currentRole };
  }

  // Alleen herstellen als de server de keuze naar de standaardrol heeft
  // omgezet. Een ander (bewust gekozen of door een beheerder gezet) role
  // laten we met rust.
  if (currentRole !== DEFAULT_ROLE) {
    return { status: 'not_applicable', desired, current: currentRole ?? null };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ user_role: desired })
    .eq('id', userId);

  if (error) {
    // Bewaar de keuze, zodat we hem bij een volgende login opnieuw kunnen
    // toepassen zodra de backend hem accepteert.
    rememberPendingAccountType(userId, desired);
    return {
      status: 'rejected',
      desired,
      current: currentRole ?? null,
      message:
        `Je accounttype '${getRoleLabel(desired)}' kon niet automatisch worden toegepast. ` +
        'Een beheerder kan dit voor je toewijzen.',
      serverMessage: error.message,
    };
  }

  clearPendingAccountType(userId);
  return { status: 'in_sync', desired, current: desired };
}
