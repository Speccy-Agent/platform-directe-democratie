// Zelfgehoste accounts: watchwoorden en sessies.
//
// Tot nu toe kwamen de accounts van Supabase Auth. Deze module vervangt
// die door een eigen accountsysteem in dezelfde SQLite-database als de
// rest van de app-data. Er zijn geen npm-dependencies nodig:
//  - wachtwoorden: scrypt uit node:crypto (bewaard als scrypt$zout$hash)
//  - sessies: een willekeurig token, waarvan alleen de SHA-256-hash in
//    de database komt. Het token zelf gaat via een httpOnly-cookie.
//
// De rest van de API verandert niet: verifyToken() geeft nog steeds een
// object met `id` en `user_metadata` terug, dus alle toegangsregels blijven
// ongewijzigd werken.

import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { db } from "./db.js";

const scryptAsync = promisify(scrypt);

// Instellingen voor de wachtwoord-hash.
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384; // ~2^14
const SCRYPT_BLOCKSIZE = 8;
const SCRYPT_PARALLELISM = 1;

// Levensduur van een sessie: 30 dagen.
const SESSION_DAYS = 30;
// Levensduur van het refresh-token: 90 dagen.
const REFRESH_DAYS = 90;

export const SESSION_COOKIE = "comotie_session";
export const REFRESH_COOKIE = "comotie_refresh";

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function nowIso() {
  return new Date().toISOString();
}

/** Hash een wachtwoord met een verse salt. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password.normalize("NFKC"), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCKSIZE,
    p: SCRYPT_PARALLELISM,
  });
  return `scrypt$${SCRYPT_COST}$${SCRYPT_BLOCKSIZE}$${SCRYPT_PARALLELISM}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Vergelijk een wachtwoord met een opgeslagen hash.
 * Geeft true/false; nooit een foutmelding (die zou de aanwezigheid van
 * een e-mailadres verklappen).
 */
export async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const cost = Number(parts[1]);
  const blockSize = Number(parts[2]);
  const parallelism = Number(parts[3]);
  if (!Number.isFinite(cost) || !Number.isFinite(blockSize) || !Number.isFinite(parallelism)) {
    return false;
  }
  let salt;
  let expected;
  try {
    salt = Buffer.from(parts[4], "hex");
    expected = Buffer.from(parts[5], "hex");
  } catch {
    return false;
  }
  if (!salt.length || !expected.length) return false;
  let derived;
  try {
    derived = await scryptAsync(password.normalize("NFKC"), salt, expected.length, {
      N: cost,
      r: blockSize,
      p: parallelism,
    });
  } catch {
    return false;
  }
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

/**
 * Zet het schema klaar. SQLite kent geen "ADD COLUMN IF NOT EXISTS" op
 * tabellen, maar deze tabellen zijn nieuw en idempotent aan te maken.
 */
export function ensureAuthSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_accounts (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      email_normalized TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      user_metadata TEXT,
      is_confirmed INTEGER DEFAULT 1,
      email_verified_at TEXT,
      verification_token_hash TEXT,
      verification_expires_at TEXT,
      verification_sent_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      refresh_token_hash TEXT,
      user_agent TEXT,
      ip TEXT,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      refresh_expires_at TEXT
    );

    CREATE TABLE IF NOT EXISTS auth_password_resets (
      id TEXT PRIMARY KEY,
      account_id TEXT,
      email_normalized TEXT,
      created_at TEXT NOT NULL,
      used_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_auth_sessions_token ON auth_sessions (token_hash);
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_account ON auth_sessions (account_id);
    CREATE INDEX IF NOT EXISTS idx_auth_accounts_email ON auth_accounts (email_normalized);
  `);

  ensureAuthTokenColumns();
  ensureAuthEmailColumns();
  migrateLegacyAccounts();
}

/**
 * Voeg de kolommen voor e-mailbevestiging toe aan bestaande accounts.
 *
 * SQLite kent geen "ADD COLUMN IF NOT EXISTS", dus we kijken welke
 * kolommen al bestaan en voegen alleen de ontbrekende toe.
 */
function ensureAuthEmailColumns() {
  const kolommen = new Set(
    db
      .prepare("PRAGMA table_info(auth_accounts)")
      .all()
      .map((kolom) => kolom.name),
  );
  const toeTeVoegen = [
    ["email_verified_at", "TEXT"],
    ["verification_token_hash", "TEXT"],
    ["verification_expires_at", "TEXT"],
    ["verification_sent_at", "TEXT"],
  ];
  for (const [naam, type] of toeTeVoegen) {
    if (!kolommen.has(naam)) {
      db.exec(`ALTER TABLE auth_accounts ADD COLUMN ${naam} ${type}`);
    }
  }
}

/**
 * Bestaande accounts grandfatheren: ze zijn al actief en hebben een
 * wachtwoord, dus we behandelen ze als bevestigd.
 *
 * Dit is een bewuste beslissing, geen toeval: de accounts bestonden
 * al vóór de e-mailbevestiging en mogen niet zomaar als onbevestigd
 * gaan gelden. Alleen accounts die ná deze migratie worden aangemaakt
 * starten onbevestigd.
 *
 * De migratie draait één keer; daarna is de vlag gezet.
 */
function migrateLegacyAccounts() {
  const naam = "email_verification_v1";
  const gedaan = db
    .prepare("SELECT name FROM auth_migrations WHERE name = ?")
    .get(naam);
  if (gedaan) return;

  db.prepare(
    "UPDATE auth_accounts SET email_verified_at = created_at " +
      "WHERE email_verified_at IS NULL AND is_confirmed = 1",
  ).run();

  db.prepare("INSERT OR IGNORE INTO auth_migrations (name, applied_at) VALUES (?, ?)").run(
    naam,
    nowIso(),
  );
}

/**
 * SQLite kent geen "ADD COLUMN IF NOT EXISTS", dus we kijken eerst welke
 * kolommen al bestaan en voegen alleen de ontbrekende toe.
 *
 * De reset-tabel kreeg later een tokenhash en een vervaldatum, zodat een
 * resetlink echte eenmaligheid heeft. Oude rijen zonder tokenhash blijven
 * onbruikbaar; dat is veiliger dan ze alsnog geldig te maken.
 */
function ensureAuthTokenColumns() {
  const kolommen = new Set(
    db
      .prepare("PRAGMA table_info(auth_password_resets)")
      .all()
      .map((kolom) => kolom.name),
  );
  const toeTeVoegen = [
    ["token_hash", "TEXT"],
    ["expires_at", "TEXT"],
  ];
  for (const [naam, type] of toeTeVoegen) {
    if (!kolommen.has(naam)) {
      db.exec(`ALTER TABLE auth_password_resets ADD COLUMN ${naam} ${type}`);
    }
  }
  db.exec(
    "CREATE INDEX IF NOT EXISTS idx_auth_password_resets_token ON auth_password_resets (token_hash)",
  );
}

/**
 * Maak een account aan. Geeft het account-id terug.
 *
 * `emailVerified` bepaalt of het e-mailadres al bevestigd is. Een
 * zelfgeregistreerd account start onbevestigd: het mag meteen inloggen,
 * maar een burgermotie pas indienen nadat de bevestigingslink is
 * gebruikt.
 */
export async function createAccount({
  email,
  password,
  userMetadata = {},
  id = null,
  confirmed = true,
  emailVerified = true,
}) {
  const emailNormalized = String(email || "").trim().toLowerCase();
  const accountId = id || randomUUID();
  const passwordHash = password ? await hashPassword(password) : null;
  const ts = nowIso();
  db.prepare(
    "INSERT OR IGNORE INTO auth_accounts " +
      "(id, email, email_normalized, password_hash, user_metadata, is_confirmed, " +
      "email_verified_at, created_at, updated_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    accountId,
    String(email || "").trim(),
    emailNormalized,
    passwordHash,
    JSON.stringify(userMetadata || {}),
    confirmed ? 1 : 0,
    emailVerified ? ts : null,
    ts,
    ts,
  );
  return accountId;
}

/** Is het e-mailadres van dit account bevestigd? */
export function isEmailVerified(accountId) {
  if (!accountId) return false;
  const row = db
    .prepare("SELECT email_verified_at FROM auth_accounts WHERE id = ?")
    .get(accountId);
  return !!(row && row.email_verified_at);
}

/**
 * Markeer het e-mailadres van een account als bevestigd.
 *
 * Het token blijft staan: wie dezelfde link nog eens opent, hoort dan
 * "al bevestigd" in plaats van een foutmelding. Het token verandert
 * niets meer; het wordt alleen ongeldig als er een nieuwe
 * bevestigingsmail wordt aangevraagd.
 */
export function markEmailVerified(accountId) {
  db.prepare(
    "UPDATE auth_accounts SET email_verified_at = ?, updated_at = ? WHERE id = ?",
  ).run(nowIso(), nowIso(), accountId);
}

/**
 * Maak een verificatietoken aan voor de e-mailbevestiging.
 *
 * Geeft { token, hash, expiresAt } terug. Alleen de hash gaat naar de
 * database; het token zelf gaat één keer per gebruiker in de mail.
 *
 * Het token is 24 uur geldig. Een nieuw token vervangt het oude, zodat
 * er per account maar één actieve bevestigingslink is.
 */
export function createEmailVerificationToken(accountId, emailNormalized, ttlHours = 24) {
  const token = randomBytes(32).toString("base64url");
  const hash = sha256(token);
  const expiresAt = new Date(
    Date.now() + ttlHours * 60 * 60 * 1000,
  ).toISOString();
  db.prepare(
    "UPDATE auth_accounts SET verification_token_hash = ?, verification_expires_at = ?, " +
      "verification_sent_at = ?, updated_at = ? WHERE id = ?",
  ).run(hash, expiresAt, nowIso(), nowIso(), accountId);
  return { token, hash, expiresAt };
}

/**
 * Zoek het account bij een verificatietoken.
 *
 * Geeft de accountrij terug, of null als het token onbekend, verlopen
 * of al gebruikt is.
 */
export function findAccountByVerificationToken(token) {
  if (!token) return null;
  const row = db
    .prepare("SELECT * FROM auth_accounts WHERE verification_token_hash = ?")
    .get(sha256(token));
  if (!row) return null;
  if (row.verification_expires_at && new Date(row.verification_expires_at).getTime() < Date.now()) {
    return null;
  }
  return row;
}

export function findAccountByEmail(email) {
  const emailNormalized = String(email || "").trim().toLowerCase();
  if (!emailNormalized) return null;
  return (
    db
      .prepare("SELECT * FROM auth_accounts WHERE email_normalized = ?")
      .get(emailNormalized) || null
  );
}

export function findAccountById(id) {
  if (!id) return null;
  return db.prepare("SELECT * FROM auth_accounts WHERE id = ?").get(id) || null;
}

/**
 * Maak een reset-token aan. Geeft { token, hash, expiresAt } terug.
 *
 * Alleen de hash van het token gaat naar de database. Wie de database
 * kopieert, kan dus geen resetlink gebruiken. Het token zelf gaat
 * één keer per gebruiker in de mail.
 */
export function createPasswordResetToken(accountId, emailNormalized, ttlHours = 1) {
  const token = randomBytes(32).toString("base64url");
  const hash = sha256(token);
  const expiresAt = new Date(
    Date.now() + ttlHours * 60 * 60 * 1000,
  ).toISOString();
  db.prepare(
    "INSERT INTO auth_password_resets " +
      "(id, account_id, email_normalized, created_at, used_at, token_hash, expires_at) " +
      "VALUES (?, ?, ?, ?, NULL, ?, ?)",
  ).run(randomUUID(), accountId, emailNormalized, nowIso(), hash, expiresAt);
  return { token, hash, expiresAt };
}

/** Zoek een geldig reset-token op. Geeft de rij terug of null. */
export function findPasswordResetByToken(token) {
  if (!token) return null;
  const row = db
    .prepare("SELECT * FROM auth_password_resets WHERE token_hash = ?")
    .get(sha256(token));
  if (!row) return null;
  if (row.used_at) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

/** Markeer een reset-token als gebruikt. */
export function consumePasswordReset(id) {
  db.prepare("UPDATE auth_password_resets SET used_at = ? WHERE id = ?").run(nowIso(), id);
}

/** Werk de metadata van een account bij (bv. bij het inloggen). */
export function updateAccountMetadata(id, userMetadata) {
  db.prepare("UPDATE auth_accounts SET user_metadata = ?, updated_at = ? WHERE id = ?").run(
    JSON.stringify(userMetadata || {}),
    nowIso(),
    id,
  );
}

/** Zet een nieuw wachtwoord voor een account. */
export async function setAccountPassword(id, password) {
  const passwordHash = await hashPassword(password);
  db.prepare("UPDATE auth_accounts SET password_hash = ?, updated_at = ? WHERE id = ?").run(
    passwordHash,
    nowIso(),
    id,
  );
}

/**
 * Maak een sessie aan. Geeft { sessionToken, refreshToken, expiresAt } terug.
 * Alleen de hash van het token wordt bewaard, dus een databasekopie
 * levert geen bruikbare sessies op.
 */
export function createSession(accountId, { userAgent = null, ip = null } = {}) {
  const sessionId = randomUUID();
  const sessionToken = randomBytes(32).toString("base64url");
  const refreshToken = randomBytes(32).toString("base64url");
  const ts = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const refreshExpiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(
    "INSERT INTO auth_sessions " +
      "(id, account_id, token_hash, refresh_token_hash, user_agent, ip, created_at, expires_at, refresh_expires_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    sessionId,
    accountId,
    sha256(sessionToken),
    sha256(refreshToken),
    userAgent,
    ip,
    ts,
    expiresAt,
    refreshExpiresAt,
  );

  return { sessionToken, refreshToken, expiresAt, refreshExpiresAt, sessionId };
}

/** Zoek een sessie op basis van het ruwe sessietoken. */
export function findSessionByToken(sessionToken) {
  if (!sessionToken) return null;
  const row = db
    .prepare("SELECT * FROM auth_sessions WHERE token_hash = ?")
    .get(sha256(sessionToken));
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return row;
}

/** Zoek een sessie op basis van het ruwe refresh-token. */
export function findSessionByRefreshToken(refreshToken) {
  if (!refreshToken) return null;
  const row = db
    .prepare("SELECT * FROM auth_sessions WHERE refresh_token_hash = ?")
    .get(sha256(refreshToken));
  if (!row) return null;
  if (row.refresh_expires_at && new Date(row.refresh_expires_at).getTime() < Date.now()) {
    return null;
  }
  return row;
}

/** Verleng een sessie: nieuw sessietoken, zelfde sessieregel. */
export function rotateSession(sessionRow, { userAgent = null, ip = null } = {}) {
  const sessionToken = randomBytes(32).toString("base64url");
  const refreshToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const refreshExpiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    "UPDATE auth_sessions SET token_hash = ?, refresh_token_hash = ?, user_agent = ?, ip = ?, " +
      "expires_at = ?, refresh_expires_at = ? WHERE id = ?",
  ).run(
    sha256(sessionToken),
    sha256(refreshToken),
    userAgent || sessionRow.user_agent,
    ip || sessionRow.ip,
    expiresAt,
    refreshExpiresAt,
    sessionRow.id,
  );
  return { sessionToken, refreshToken, expiresAt, refreshExpiresAt };
}

/** Verwijder een sessie (uitloggen). */
export function revokeSession(sessionId) {
  db.prepare("DELETE FROM auth_sessions WHERE id = ?").run(sessionId);
}

/** Verwijder alle sessies van een account (bij wachtwoordwijziging). */
export function revokeAllSessions(accountId) {
  db.prepare("DELETE FROM auth_sessions WHERE account_id = ?").run(accountId);
}

/** Ruim verlopen sessies op. */
export function pruneExpiredSessions() {
  db.prepare("DELETE FROM auth_sessions WHERE expires_at < ?").run(nowIso());
}

/** Opties voor de sessiecookie. */
export function sessionCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    expires: new Date(expiresAt),
  };
}

export function refreshCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/api/auth",
    expires: new Date(expiresAt),
  };
}

/**
 * Zet de auth-cookies en geef een token terug voor de API-veiligheidslaag.
 */
export function issueSession(accountId, { userAgent = null, ip = null, res = null } = {}) {
  const sess = createSession(accountId, { userAgent, ip });
  if (res) {
    appendCookie(res, SESSION_COOKIE, sess.sessionToken, sessionCookieOptions(sess.expiresAt));
    appendCookie(res, REFRESH_COOKIE, sess.refreshToken, refreshCookieOptions(sess.refreshExpiresAt));
  }
  return sess;
}

export function appendCookie(res, name, value, options) {
  const parts = [`${name}=${value}`];
  parts.push(`Path=${options.path || "/"}`);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  const existing = res.getHeader("Set-Cookie");
  const cookie = parts.join("; ");
  if (!existing) res.setHeader("Set-Cookie", [cookie]);
  else if (Array.isArray(existing)) res.setHeader("Set-Cookie", [...existing, cookie]);
  else res.setHeader("Set-Cookie", [existing, cookie]);
}

export function clearAuthCookies(res) {
  appendCookie(res, SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    expires: new Date(0),
  });
  appendCookie(res, REFRESH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/api/auth",
    expires: new Date(0),
  });
}

/** Parse de Cookie-header. */
export function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== "string") return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}
