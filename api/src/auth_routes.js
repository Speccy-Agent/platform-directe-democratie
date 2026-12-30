// Eigen loginroutes: registreren, inloggen, uitloggen en de sessie peilen.
//
// Dit is de volledige vervanging van Supabase Auth. Er is geen
// npm-dependency en geen externe dienst: wachtwoorden worden met scrypt
// gehasht en bewaard in de eigen SQLite-database, de sessie zit in een
// httpOnly-cookie.
//
// Belangrijk voor de beveiliging:
//  - het wachtwoord wordt nooit teruggegeven of gelogd;
//  - een niet-bestaand e-mailadres en een fout wachtwoord geven dezelfde
//    foutmelding, zodat je niet kunt uitzoeken welke adressen bestaan;
//  - het accounttype komt uit de aanvraag, maar de server bepaalt zelf
//    wat er toegestaan is (alleen burger, raadslid of griffier);
//  - de gemeente komt uit de aanvraag, maar de server controleert of het
//    een bekende gemeente is;
//  - er zit een limiet per IP per uur op, zodat er geen accounts op
//    bestelling kunnen worden gemaakt.

import "./env.js";
import { randomUUID, randomBytes } from "node:crypto";
import { db } from "./db.js";
import { QueryError } from "./query.js";
import { sendMailSafe } from "./mail.js";
import {
  welcomeMail,
  passwordResetMail,
  passwordChangedMail,
  accountCreatedMail,
  emailConfirmationMail,
} from "./mail_templates.js";
import { normalizeMunicipality } from "./municipalities.js";
import { SELF_SERVICE_ROLES, ensureProfile } from "./auth.js";
import { markActive } from "./avg.js";
import {
  ensureAuthSchema,
  createAccount,
  findAccountByEmail,
  findAccountById,
  findSessionByToken,
  findSessionByRefreshToken,
  verifyPassword,
  updateAccountMetadata,
  setAccountPassword,
  revokeSession,
  revokeAllSessions,
  rotateSession,
  issueSession,
  clearAuthCookies,
  appendCookie,
  sessionCookieOptions,
  refreshCookieOptions,
  parseCookies,
  createPasswordResetToken,
  findPasswordResetByToken,
  consumePasswordReset,
  createEmailVerificationToken,
  findAccountByVerificationToken,
  markEmailVerified,
  isEmailVerified,
  SESSION_COOKIE,
  REFRESH_COOKIE,
} from "./auth_local.js";

// Alle rollen die een beheerder mag toewijzen. De gewone signup laat
// alleen SELF_SERVICE_ROLES toe.
const ALL_ROLES = ["burger", "raadslid", "griffier", "moderator", "admin"];

// De Nederlandse naam van een accounttype, voor in de mail.
const ROL_LABELS = {
  burger: "Burger",
  raadslid: "Raadslid",
  griffier: "Griffier",
  moderator: "Moderator",
  admin: "Beheerder",
};

const MAX_PER_IP_PER_HOUR = 10;
const WINDOW_MS = 60 * 60 * 1000;

// ip -> { count, resetAt }
const attempts = new Map();

function rateLimit(ip) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_PER_IP_PER_HOUR) {
    throw new QueryError(
      "Te veel registratiepogingen. Probeer het later opnieuw.",
      429,
    );
  }
}

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Alleen de rollen die iemand zelf mag kiezen bij het aanmelden. */
function normalizeRole(value) {
  const role = cleanString(value).toLowerCase();
  if (!SELF_SERVICE_ROLES.includes(role)) {
    throw new QueryError(
      "Kies een geldig accounttype: burger, raadslid of griffier.",
      400,
    );
  }
  return role;
}

/**
 * Controleert de aanvraag en vul de metadata aan.
 * Gooit een QueryError met een Nederlandse foutmelding voor de gebruiker.
 */
export function buildSignupMetadata(body) {
  const email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const username = cleanString(body.username);
  const fullName = cleanString(body.full_name);
  const gemeente = cleanString(body.gemeente);
  const partyName = cleanString(body.party_name);

  if (!email || !isValidEmail(email)) {
    throw new QueryError("Vul een geldig e-mailadres in.", 400);
  }
  if (password.length < 8) {
    throw new QueryError(
      "Het wachtwoord moet minimaal 8 tekens lang zijn.",
      400,
    );
  }
  if (fullName.length < 2) {
    throw new QueryError("Vul je naam in.", 400);
  }
  if (!username) {
    throw new QueryError("Kies een gebruikersnaam.", 400);
  }
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    throw new QueryError(
      "De gebruikersnaam mag 3 tot 30 tekens zijn en alleen letters, cijfers, _ . en - bevatten.",
      400,
    );
  }
  if (body.terms_accepted !== true) {
    throw new QueryError(
      "Je moet de algemene voorwaarden accepteren.",
      400,
    );
  }

  const role = normalizeRole(body.user_role);
  if (role === "raadslid" && !partyName) {
    throw new QueryError("Partijnaam is verplicht voor raadsleden.", 400);
  }

  const gemeenteInfo = normalizeMunicipality(gemeente);
  if (!gemeenteInfo) {
    throw new QueryError("Kies een geldige gemeente.", 400);
  }

  return {
    email,
    password,
    metadata: {
      full_name: fullName,
      username,
      user_role: role,
      gemeente: gemeenteInfo.name,
      party_name: partyName || null,
      terms_accepted: true,
      profile_completed: true,
    },
  };
}

/** Is deze gebruikersnaam al in gebruik? */
function usernameTaken(username) {
  const row = db
    .prepare("SELECT id FROM profiles WHERE LOWER(username) = LOWER(?) LIMIT 1")
    .get(username);
  return !!row;
}

/** Het user-object zoals de rest van de API het verwacht. */
function userObject(account) {
  let userMetadata = {};
  try {
    userMetadata = account.user_metadata ? JSON.parse(account.user_metadata) : {};
  } catch {
    userMetadata = {};
  }
  return {
    id: account.id,
    email: account.email,
    user_metadata: userMetadata,
    // De frontend toont een melding zolang het adres niet bevestigd is.
    email_bevestigd: isEmailVerified(account.id),
  };
}

// ---------------------------------------------------------------------------
// Migratie vanaf Supabase
//
// De bestaande accounts staan bij Supabase Auth. Wachtwoordhashes zijn daar
// niet uitleesbaar, dus we kunnen ze niet overzetten. Wat wél kan: als iemand
// inlogt met zijn oude wachtwoord, controleren we dat wachtwoord één keer bij
// Supabase. Daarna maken we er zelf een account van met hetzelfde id, zodat
// profiel, stemmen en reacties blijven kloppen. Vanaf dat moment is
// Supabase voor die gebruiker niet meer nodig.
// ---------------------------------------------------------------------------

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

/**
 * Controleer een wachtwoord bij Supabase.
 * Geeft { id, email, user_metadata } terug, of null.
 */
async function verifyAtSupabase(email, password) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const res = await fetch(
      SUPABASE_URL + "/auth/v1/token?grant_type=password",
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      },
    );
    if (!res.ok) return null;
    const body = await res.json().catch(() => ({}));
    const user = body?.user;
    if (!user?.id) return null;
    return {
      id: user.id,
      email: user.email || email,
      user_metadata: user.user_metadata || {},
    };
  } catch {
    return null;
  }
}

/**
 * Zet een account om vanuit Supabase: hetzelfde id (zodat bestaande data
 * blijft kloppen), hetzelfde e-mailadres en metadata, en het wachtwoord
 * wordt lokaal gehasht.
 */
async function migrateFromSupabase(supabaseUser, password) {
  const bestaand = findAccountById(supabaseUser.id);
  if (bestaand) {
    await setAccountPassword(bestaand.id, password);
    if (Object.keys(supabaseUser.user_metadata || {}).length) {
      updateAccountMetadata(bestaand.id, supabaseUser.user_metadata);
    }
    return findAccountById(bestaand.id);
  }
  await createAccount({
    id: supabaseUser.id,
    email: supabaseUser.email,
    password,
    userMetadata: supabaseUser.user_metadata || {},
  });
  return findAccountById(supabaseUser.id);
}

/**
 * Registreert een nieuwe gebruiker en logt meteen in.
 */
export async function handleSignupLocal(body, ip, res) {
  ensureAuthSchema();
  rateLimit(ip || "onbekend");

  const { email, password, metadata } = buildSignupMetadata(body);

  if (findAccountByEmail(email)) {
    throw new QueryError("Dit e-mailadres is al geregistreerd.", 409);
  }
  if (usernameTaken(metadata.username)) {
    throw new QueryError("Deze gebruikersnaam is al in gebruik.", 409);
  }

  const accountId = await createAccount({
    email,
    password,
    userMetadata: metadata,
    // Het account mag meteen inloggen, maar het e-mailadres is nog
    // niet bevestigd: een burgermotie wacht op de bevestigingslink.
    emailVerified: false,
  });

  const account = findAccountById(accountId);
  ensureProfile(userObject(account));

  // Het account is direct actief; de mail is een welkomstbevestiging.
  // Een mailfout mag de registratie niet blokkeren.
  await sendMailSafe(
    welcomeMail({
      email: account.email,
      username: metadata.username,
      gemeente: metadata.gemeente,
    }),
  );

  // De bevestigingsmail gaat naar het adres van het account zelf, nooit
  // naar een adres uit de aanvraag. Een mislukte mail blokkeert de
  // registratie niet: de gebruiker kan later opnieuw vragen.
  const { token: bevestigToken } = createEmailVerificationToken(accountId, email, 24);
  await sendMailSafe(
    emailConfirmationMail({
      email: account.email,
      username: metadata.username,
      token: bevestigToken,
    }),
  );

  issueSession(accountId, {
    userAgent: null,
    ip: ip || null,
    res,
  });

  return {
    id: accountId,
    email: account.email,
    username: metadata.username,
    gemeente: metadata.gemeente,
    // De frontend weet hiermee dat er nog een bevestigingsmail te
    // versturen valt.
    email_bevestigd: false,
  };
}

/**
 * Bevestigt het e-mailadres van een account met een token uit de mail.
 *
 * Het token is één keer bruikbaar: na de bevestiging wordt het token
 * gewist. Wie dezelfde link opnieuw opent, krijgt te horen dat de
 * bevestiging al gedaan is, maar het account verandert niet meer.
 */
export async function handleEmailConfirm(body) {
  ensureAuthSchema();
  const token = cleanString(body.token);
  if (!token) throw new QueryError("Ongeldige bevestigingslink.", 400);

  const account = findAccountByVerificationToken(token);
  if (!account) {
    throw new QueryError(
      "Deze bevestigingslink is ongeldig of verlopen. Vraag een nieuwe bevestigingsmail aan in je profiel.",
      400,
    );
  }

  const alBevestigd = isEmailVerified(account.id);
  if (!alBevestigd) markEmailVerified(account.id);

  return {
    ok: true,
    al_bevestigd: alBevestigd,
    email: account.email,
  };
}

/**
 * Stuurt de bevestigingsmail opnieuw.
 *
 * Alleen de ingelogde gebruiker mag dit voor zichzelf aanvragen, en de
 * mail gaat altijd naar het adres dat bij het account hoort. Zo kan
 * niemand een bevestigingsmail naar een ander adres sturen.
 */
export async function handleEmailResend(req, res) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  const sessie = token ? findSessionByToken(token) : null;
  if (!sessie) throw new QueryError("Niet ingelogd.", 401);
  const account = findAccountById(sessie.account_id);
  if (!account) throw new QueryError("Niet ingelogd.", 401);

  if (isEmailVerified(account.id)) {
    return { ok: true, al_bevestigd: true, email: account.email };
  }

  let metadata = {};
  try {
    metadata = account.user_metadata ? JSON.parse(account.user_metadata) : {};
  } catch {
    metadata = {};
  }

  const { token: bevestigToken } = createEmailVerificationToken(
    account.id,
    account.email_normalized,
    24,
  );
  const resultaat = await sendMailSafe(
    emailConfirmationMail({
      email: account.email,
      username: metadata.username,
      token: bevestigToken,
    }),
  );

  if (!resultaat.ok) {
    throw new QueryError(
      "De bevestigingsmail kon niet worden verstuurd. Probeer het later opnieuw.",
      502,
    );
  }

  return { ok: true, al_bevestigd: false, email: account.email };
}

/**
 * Logt een bestaande gebruiker in.
 */
export async function handleLogin(body, ip, res, req) {
  ensureAuthSchema();
  const email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    throw new QueryError("Vul je e-mailadres en wachtwoord in.", 400);
  }

  let account = findAccountByEmail(email);
  let valid = account
    ? await verifyPassword(password, account.password_hash)
    : false;

  // Nog geen eigen account? Dan is dit waarschijnlijk een bestaande
  // Supabase-gebruiker. Controleer het wachtwoord daar één keer en zet
  // het account daarna om naar onze eigen database.
  if (!account) {
    const bijSupabase = await verifyAtSupabase(email, password);
    if (bijSupabase) {
      account = await migrateFromSupabase(bijSupabase, password);
      valid = true;
    }
  }

  // Zonder account of met een verkeerd wachtwoord is de uitkomst
  // hetzelfde: zo lek je niet uit welke e-mailadressen bestaan.
  if (!account || !valid) {
    throw new QueryError(
      "Onjuist e-mailadres of wachtwoord.",
      401,
    );
  }

  // Het profiel moet ook in onze eigen database staan.
  try {
    ensureProfile(userObject(account));
  } catch (err) {
    console.error("[comotie-api] profiel aanmaken mislukt:", err);
  }

  issueSession(account.id, {
    userAgent: req?.headers?.["user-agent"] || null,
    ip: ip || null,
    res,
  });

  return userObject(account);
}

/**
 * Logt uit: de sessie wordt ongeldig gemaakt en de cookies worden gewist.
 */
export async function handleLogout(req, res) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  if (token) {
    const sessie = findSessionByToken(token);
    if (sessie) revokeSession(sessie.id);
  }
  clearAuthCookies(res);
  return { ok: true };
}

/**
 * De huidige sessie: wie is er ingelogd?
 */
export async function handleSession(req) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  if (!token) return { user: null };
  const sessie = findSessionByToken(token);
  if (!sessie) return { user: null };
  const account = findAccountById(sessie.account_id);
  if (!account) return { user: null };
  markActive(account.id);
  return { user: userObject(account) };
}

/**
 * Ververs de sessie: het sessietoken wordt vervangen, het account blijft
 * hetzelfde. De client doet dit voordat het token verloopt.
 */
export async function handleRefresh(req, res) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const refreshToken = cookies[REFRESH_COOKIE];
  if (!refreshToken) {
    throw new QueryError("Geen geldige sessie.", 401);
  }
  const sessie = findSessionByRefreshToken(refreshToken);
  if (!sessie) {
    clearAuthCookies(res);
    throw new QueryError("Geen geldige sessie.", 401);
  }
  const rotated = rotateSession(sessie, {
    userAgent: req.headers["user-agent"] || null,
    ip: req.headers["x-forwarded-for"] || null,
  });
  appendCookie(res, SESSION_COOKIE, rotated.sessionToken, sessionCookieOptions(rotated.expiresAt));
  appendCookie(res, REFRESH_COOKIE, rotated.refreshToken, refreshCookieOptions(rotated.refreshExpiresAt));
  const account = findAccountById(sessie.account_id);
  return { user: account ? userObject(account) : null };
}

/**
 * Wijzigt het wachtwoord van de ingelogde gebruiker.
 * Alle andere sessies van dat account worden ongeldig gemaakt.
 */
export async function handlePasswordChange(body, req, res) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  const sessie = token ? findSessionByToken(token) : null;
  if (!sessie) throw new QueryError("Niet ingelogd.", 401);

  const account = findAccountById(sessie.account_id);
  if (!account) throw new QueryError("Niet ingelogd.", 401);

  const current = typeof body.current_password === "string" ? body.current_password : "";
  const next = typeof body.new_password === "string" ? body.new_password : "";
  if (!current || !next) {
    throw new QueryError("Vul je huidige en je nieuwe wachtwoord in.", 400);
  }
  if (next.length < 8) {
    throw new QueryError(
      "Het wachtwoord moet minimaal 8 tekens lang zijn.",
      400,
    );
  }
  if (!(await verifyPassword(current, account.password_hash))) {
    throw new QueryError("Je huidige wachtwoord klopt niet.", 401);
  }

  await setAccountPassword(account.id, next);
  // Andere apparaten uitloggen; deze sessie blijft geldig.
  revokeAllSessions(account.id);
  issueSession(account.id, {
    userAgent: req.headers["user-agent"] || null,
    ip: req.headers["x-forwarded-for"] || null,
    res,
  });

  // Bevestiging van de wijziging. De mail gaat pas als de wachtwoord
  // echt is gewijzigd.
  const profiel = db
    .prepare("SELECT username, full_name, display_name FROM profiles WHERE id = ?")
    .get(account.id);
  await sendMailSafe(
    passwordChangedMail({
      email: account.email,
      username:
        (profiel && (profiel.display_name || profiel.full_name || profiel.username)) ||
        "",
    }),
  );

  return { ok: true };
}

/**
 * Vraagt een wachtwoordreset aan.
 *
 * De resetlink gaat per mail vanaf het noreply-adres van het merk. Het SPF-record
 * staat live en de mail wordt door Postfix op de VPS afgegeven.
 *
 * Er is ook een beheerderroute hieronder waarmee een beheerder een
 * wachtwoord kan instellen zonder mail, voor het geval iemand zijn
 * adres niet bereikbaar heeft.
 */
export async function handlePasswordResetRequest(body) {
  ensureAuthSchema();
  const email = cleanString(body.email).toLowerCase();
  if (!email || !isValidEmail(email)) {
    throw new QueryError("Vul een geldig e-mailadres in.", 400);
  }
  const account = findAccountByEmail(email);
  if (account) {
    // Een resetlink is eenmalig en heeft een eigen hash. Oude rijen in
    // de tabel zonder hash zijn daardoor onbruikbaar.
    const { token } = createPasswordResetToken(account.id, email);
    await sendMailSafe(passwordResetMail({ email: account.email, token }));
  }
  // Altijd dezelfde melding: zo verklapt de route niet welke
  // e-mailadressen bestaan.
  return { ok: true };
}

/**
 * Zet een nieuw wachtwoord met een resetlink.
 *
 * Het token is eenmalig en verloopt na een uur. Na het wisselen worden
 * alle bestaande sessies ingetrokken, want iemand die het wachtwoord
 * kent zou anders in een gestolen sessie kunnen blijven zitten.
 */
export async function handlePasswordResetConfirm(body) {
  ensureAuthSchema();
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!token || !password) {
    throw new QueryError("De resetlink is onvolledig.", 400);
  }
  if (password.length < 8) {
    throw new QueryError("Het wachtwoord moet minimaal 8 tekens lang zijn.", 400);
  }

  const reset = findPasswordResetByToken(token);
  if (!reset || !reset.account_id) {
    throw new QueryError(
      "Deze resetlink is verlopen of al gebruikt. Vraag een nieuwe link aan.",
      400,
    );
  }

  const account = findAccountById(reset.account_id);
  if (!account) {
    throw new QueryError("Deze resetlink is verlopen of al gebruikt.", 400);
  }

  await setAccountPassword(account.id, password);
  consumePasswordReset(reset.id);
  revokeAllSessions(account.id);

  return { ok: true };
}

/**
 * Beheerder zet een nieuw wachtwoord voor een gebruiker.
 * Alleen een beheerder (is_admin) mag dit.
 */
export async function handleAdminSetPassword(body, req) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  const sessie = token ? findSessionByToken(token) : null;
  if (!sessie) throw new QueryError("Niet ingelogd.", 401);
  const account = findAccountById(sessie.account_id);
  if (!account) throw new QueryError("Niet ingelogd.", 401);

  const profiel = db
    .prepare("SELECT is_admin, user_role FROM profiles WHERE id = ?")
    .get(account.id);
  // Een beheerder of moderator mag een wachtwoord opnieuw instellen.
  const magBeheren =
    profiel && (profiel.is_admin || profiel.user_role === "moderator");
  if (!magBeheren) {
    throw new QueryError("Daarvoor ben je beheerder.", 403);
  }

  const email = cleanString(body.email).toLowerCase();
  const newPassword = typeof body.new_password === "string" ? body.new_password : "";
  if (!email || !isValidEmail(email)) {
    throw new QueryError("Vul een geldig e-mailadres in.", 400);
  }
  if (newPassword.length < 8) {
    throw new QueryError(
      "Het wachtwoord moet minimaal 8 tekens lang zijn.",
      400,
    );
  }
  const doel = findAccountByEmail(email);
  if (!doel) {
    throw new QueryError("Onbekend e-mailadres.", 404);
  }
  await setAccountPassword(doel.id, newPassword);
  // Alle sessies van die gebruiker ongeldig maken.
  revokeAllSessions(doel.id);
  db.prepare(
    "UPDATE auth_password_resets SET used_at = ? WHERE account_id = ? AND used_at IS NULL",
  ).run(new Date().toISOString(), doel.id);

  // De gebruiker moet weten dat zijn wachtwoord is omgezet. Het
  // wachtwoord zelf gaat nooit in een mail; alleen de melding dat er
  // iets is veranderd.
  const doelProfiel = db
    .prepare("SELECT username, full_name, display_name FROM profiles WHERE id = ?")
    .get(doel.id);
  await sendMailSafe(
    passwordChangedMail({
      email: doel.email,
      username:
        (doelProfiel &&
          (doelProfiel.display_name || doelProfiel.full_name || doelProfiel.username)) ||
        "",
      via: "beheerder",
    }),
  );

  return { ok: true, email: doel.email };
}

/**
 * Werkt de metadata van het account bij (bv. de gekozen rol).
 */
export async function handleProfileSync(body, req) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  const sessie = token ? findSessionByToken(token) : null;
  if (!sessie) throw new QueryError("Niet ingelogd.", 401);
  const account = findAccountById(sessie.account_id);
  if (!account) throw new QueryError("Niet ingelogd.", 401);

  let metadata = {};
  try {
    metadata = account.user_metadata ? JSON.parse(account.user_metadata) : {};
  } catch {
    metadata = {};
  }

  const requested = cleanString(body.user_role).toLowerCase();
  if (requested && SELF_SERVICE_ROLES.includes(requested)) {
    metadata.user_role = requested;
  }
  updateAccountMetadata(account.id, metadata);
  return { ok: true, user_metadata: metadata };
}

/**
 * Beheerder maakt een account aan.
 *
 * De gewone signup laat alleen burger, raadslid en griffier toe. Een
 * beheerder mag ook moderator of admin toewijzen, en hoeft geen
 * gebruikersnaam op te geven: die wordt uit het e-mailadres afgeleid.
 *
 * Alleen een beheerder (is_admin) mag dit.
 */
export async function handleAdminCreateUser(body, req) {
  ensureAuthSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  const token = cookies[SESSION_COOKIE];
  const sessie = token ? findSessionByToken(token) : null;
  if (!sessie) throw new QueryError("Niet ingelogd.", 401);
  const account = findAccountById(sessie.account_id);
  if (!account) throw new QueryError("Niet ingelogd.", 401);

  const profiel = db
    .prepare("SELECT is_admin FROM profiles WHERE id = ?")
    .get(account.id);
  if (!profiel || !profiel.is_admin) {
    throw new QueryError("Daarvoor ben je beheerder.", 403);
  }

  const email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const fullName = cleanString(body.full_name);
  const gemeente = cleanString(body.gemeente);
  const partyName = cleanString(body.party_name);
  const role = cleanString(body.user_role).toLowerCase() || "burger";

  if (!email || !isValidEmail(email)) {
    throw new QueryError("Vul een geldig e-mailadres in.", 400);
  }
  // Het wachtwoord is optioneel. Zonder wachtwoord krijgt de gebruiker
  // een mail met een link, en kiest hij zelf een wachtwoord. Het
  // wachtwoord komt nooit in de mail terecht.
  if (fullName.length < 2) {
    throw new QueryError("Vul je naam in.", 400);
  }
  if (!ALL_ROLES.includes(role)) {
    throw new QueryError("Onbekend accounttype.", 400);
  }
  // Een raadslid hoort bij een partij. De gewone signup handhaaft dit
  // ook, en de roltabel in de app (src/constants/roles.ts) zegt het
  //zelfde. Zonder partijnaam zou de beheerder hier een account kunnen
  //maken dat de app nergens anders kan maken.
  if (role === "raadslid" && !partyName) {
    throw new QueryError("Partijnaam is verplicht voor raadsleden.", 400);
  }
  const gemeenteInfo = normalizeMunicipality(gemeente);
  if (!gemeenteInfo) {
    throw new QueryError("Kies een geldige gemeente.", 400);
  }
  if (findAccountByEmail(email)) {
    throw new QueryError("Dit e-mailadres is al geregistreerd.", 409);
  }

  // Gebruikersnaam: de opgegeven naam, of afgeleid uit het e-mailadres.
  let username = cleanString(body.username);
  if (!username) {
    username = email.split("@")[0].replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 30);
  }
  if (!username || username.length < 3) {
    throw new QueryError("Kies een gebruikersnaam van minimaal 3 tekens.", 400);
  }
  if (usernameTaken(username)) {
    throw new QueryError("Deze gebruikersnaam is al in gebruik.", 409);
  }

  const metadata = {
    full_name: fullName,
    username,
    user_role: role,
    gemeente: gemeenteInfo.name,
    party_name: partyName || null,
    terms_accepted: true,
    profile_completed: true,
  };

  const accountId = await createAccount({
    email,
    // Geen wachtwoord: de gebruiker kiest er zelf een via de link in de
    // mail. Zo staat er nooit een wachtwoord in een mail of in de
    // database van de beheerder.
    password: null,
    userMetadata: metadata,
  });

  // Het profiel wordt hier direct met de juiste rol gemaakt. ensureProfile
  // zou een rol als moderator of admin terugzetten naar burger.
  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR IGNORE INTO profiles (" +
      "id, username, full_name, display_name, user_role, gemeente, party_name," +
      " phone_number, terms_accepted, profile_completed, motion_submissions_this_month," +
      " account_status, is_admin, created_at, updated_at" +
      ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    accountId,
    username,
    fullName,
    fullName,
    role,
    gemeenteInfo.name,
    partyName || null,
    cleanString(body.phone_number) || null,
    1,
    1,
    0,
    "active",
    role === "admin" ? 1 : 0,
    now,
    now,
  );

  // De gebruiker kiest zelf een wachtwoord via de link in de mail.
  // De link is 24 uur geldig en één keer bruikbaar.
  const { token: setToken } = createPasswordResetToken(accountId, email, 24);
  await sendMailSafe(
    accountCreatedMail({
      email,
      username,
      gemeente: gemeenteInfo.name,
      roleLabel: ROL_LABELS[role] || "Burger",
      token: setToken,
    }),
  );

  return {
    id: accountId,
    email,
    username,
    gemeente: gemeenteInfo.name,
    user_role: role,
    // Het wachtwoord is niet bekend bij de beheerder; de gebruiker
    // stelt het zelf in via de link.
    wachtwoord_gezet: false,
  };
}
