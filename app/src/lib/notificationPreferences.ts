// De notificatievoorkeuren van een gebruiker.
//
// Per soort melding kiest de gebruiker het kanaal: e-mail, browsernotificatie,
// of beide. De voorkeuren staan in `profiles.notification_preferences` als
// JSON in een TEXT-kolom, dus de database bewaart bijvoorbeeld:
//
//   { "motion_votes": { "email": true, "browser": false }, ... }
//
// Oude profielen bevatten nog de kale booleans uit de eerste versie
// (`{ "motion_votes": true }`). Die lezen we als "alleen e-mail", en de
// browserkeuze komt dan uit de lokale instellingen van de gebruiker, zie
// `migreerLokaleBrowserInstellingen`.

export const NOTIFICATIE_TYPES = [
  'comment_likes',
  'comment_replies',
  'motion_comments',
  'motion_votes',
  'raads_motion_comments',
  'deadline_reminders',
  'motion_status_updates',
  'new_gemeente_motions',
  'community_comments',
  'weekly_digest',
  'onboarding',
] as const

export type NotificatieType = (typeof NOTIFICATIE_TYPES)[number]

export type NotificatieKanaal = 'email' | 'browser'

export interface NotificatieVoorkeur {
  email: boolean
  browser: boolean
}

export type NotificationPreferences = Record<NotificatieType, NotificatieVoorkeur>

/**
 * De standaardvoorkeuren.
 *
 * E-mail staat aan, browser uit. Browsernotificaties zijn opdringerijk en
 * vragen een aparte toestemming in de browser, dus die zet je zelf aan.
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences =
  NOTIFICATIE_TYPES.reduce((acc, type) => {
    acc[type] = { email: true, browser: false }
    return acc
  }, {} as NotificationPreferences)

/** Is dit de oude vorm met kale booleans? */
export function isLegacyVorm(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return true
  return Object.values(raw as Record<string, unknown>).some((v) => typeof v === 'boolean')
}

/**
 * Lees de voorkeuren uit de database, ongeacht de vorm.
 *
 * Ontbreekt een sleutel of is de waarde onleesbaar, dan geldt de standaard.
 * Zo blokkeert een kapotte voorkeur nooit de app.
 */
export function normalizeNotificationPreferences(raw: unknown): NotificationPreferences {
  const uit: NotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
  }
  if (!raw || typeof raw !== 'object') return uit

  const bron = raw as Record<string, unknown>
  for (const type of NOTIFICATIE_TYPES) {
    const waarde = bron[type]
    if (typeof waarde === 'boolean') {
      // Oude vorm: alleen e-mail.
      uit[type] = { email: waarde, browser: false }
      continue
    }
    if (waarde && typeof waarde === 'object') {
      const kanaal = waarde as Record<string, unknown>
      uit[type] = {
        email: typeof kanaal.email === 'boolean' ? kanaal.email : true,
        browser: typeof kanaal.browser === 'boolean' ? kanaal.browser : false,
      }
    }
  }
  return uit
}

/** Zijn er verschillen tussen twee voorkeurensets? */
export function notificationPreferencesVerschillen(
  a: NotificationPreferences,
  b: NotificationPreferences,
): boolean {
  return NOTIFICATIE_TYPES.some(
    (type) => a[type].email !== b[type].email || a[type].browser !== b[type].browser,
  )
}

/** Zijn alle kanalen uit? */
export function alleNotificatiesUit(prefs: NotificationPreferences): boolean {
  return NOTIFICATIE_TYPES.every((type) => !prefs[type].email && !prefs[type].browser)
}

/**
 * Neem de lokale browserinstellingen over in de servervoorkeuren.
 *
 * Vóór deze wijziging stonden de browserkeuzes alleen in localStorage, per
 * browser. Wie ze daar had uitgezet, wil ze niet opeens terug. We halen ze
 * daarom op en zetten ze in het kanaal `browser` van de servervoorkeuren.
 *
 * Geeft de gewijzigde voorkeuren terug, plus of er iets is overgezet.
 */
export function migreerLokaleBrowserInstellingen(
  serverVoorkeuren: unknown,
  lokaal: unknown,
): { voorkeuren: NotificationPreferences; gemigreerd: boolean } {
  const voorkeuren = normalizeNotificationPreferences(serverVoorkeuren)
  if (!lokaal || typeof lokaal !== 'object') {
    return { voorkeuren, gemigreerd: false }
  }

  const instellingen = lokaal as {
    enabled?: boolean
    types?: Record<string, boolean>
  }
  const types = instellingen.types || {}
  const aan = instellingen.enabled === true

  let gemigreerd = false
  for (const type of NOTIFICATIE_TYPES) {
    const lokaalAan = aan && types[type] === true
    if (voorkeuren[type].browser !== lokaalAan) {
      voorkeuren[type] = { ...voorkeuren[type], browser: lokaalAan }
      gemigreerd = true
    }
  }
  return { voorkeuren, gemigreerd }
}
