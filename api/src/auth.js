// Authenticatie: de accounts en sessies draaien op onze eigen server.
//
// Er is geen Supabase meer nodig voor het inloggen: wachtwoorden staan in
// de eigen database (scrypt) en de sessie zit in een httpOnly-cookie.
// Supabase wordt alleen nog aangevraagd als een oud, bestaand token nog
// geldig is; zo blijft de overgang soepel voor mensen die al ingelogd waren.
//
// De vorm van het user-object blijft hetzelfde ({ id, email, user_metadata }),
// dus alle toegangsregels in authorization.js werken ongewijzigd door.

import "./env.js";
import { db } from "./db.js";
import { normalizeMunicipality } from "./municipalities.js";
import { markActive } from "./avg.js";
import {
  ensureAuthSchema,
  findSessionByToken,
  findAccountById,
  parseCookies,
  SESSION_COOKIE,
} from "./auth_local.js";

/** Accounttypes die iemand bij de aanmelding zelf mag kiezen. */
export const SELF_SERVICE_ROLES = ["burger", "raadslid", "griffier"];

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";

// Het eigen accountschema staat klaar zodra de eerste aanroep binnenkomt.
let schemaReady = false;
function ensureSchema() {
  if (schemaReady) return;
  ensureAuthSchema();
  schemaReady = true;
}

// token -> { user, expiresAt }, kort bewaard om Supabase niet te overbelasten
const cache = new Map();
const CACHE_TTL_MS = 60_000;
const CACHE_MAX = 500;

function cacheGet(token) {
  const hit = cache.get(token);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(token);
    return null;
  }
  return hit.user;
}

function cacheSet(token, user) {
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(token, { user, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Zoek de gebruiker bij een lokaal sessietoken.
 * Geeft { id, email, user_metadata } terug, of null.
 */
function userFromLocalSession(token) {
  ensureSchema();
  const sessie = findSessionByToken(token);
  if (!sessie) return null;
  const account = findAccountById(sessie.account_id);
  if (!account) return null;
  markActive(account.id);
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
    session_id: sessie.id,
    local: true,
  };
}

/**
 * Verifieer een Bearer-token.
 *
 * Eerst de eigen sessies (snel, lokaal). Daarna, als terugvalpad, een oud
 * Supabase-token, zodat mensen die al ingelogd waren niet uitgelogd worden
 * tijdens de overgang.
 *
 * Geeft { id, email, ... } terug, of null als het token ongeldig is.
 */
export async function verifyToken(token) {
  if (!token) return null;

  const lokaal = userFromLocalSession(token);
  if (lokaal) return lokaal;

  const cached = cacheGet(token);
  if (cached) return cached;

  if (!SUPABASE_ANON_KEY) {
    // Zonder key kunnen we niets verifiëren; expliciet falen is beter
    // dan stilzwijgend alles toelaten.
    return null;
  }

  try {
    const res = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + token,
      },
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (!user || !user.id) return null;
    cacheSet(token, user);
    return user;
  } catch {
    return null;
  }
}

export function tokenFromRequest(req) {
  const header = req.headers["authorization"] || req.headers["Authorization"];
  if (!header || typeof header !== "string") return null;
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * Het sessietoken van een verzoek: eerst de Bearer-header, daarna de
 * httpOnly-cookie. De cookie is de normale route; de header blijft
 * ondersteund zodat bestaande clients en tests blijven werken.
 */
export function sessionTokenFromRequest(req) {
  const bearer = tokenFromRequest(req);
  if (bearer) return bearer;
  ensureSchema();
  const cookies = parseCookies(req.headers["cookie"]);
  return cookies[SESSION_COOKIE] || null;
}

/**
 * De ingelogde gebruiker van een verzoek, of null.
 * Dit is de functie die alle schrijfacties gebruiken.
 */
export async function userFromRequest(req) {
  const token = sessionTokenFromRequest(req);
  if (!token) return null;
  return await verifyToken(token);
}

/** Haal het profiel op uit de eigen database, of null. */
export function loadProfile(userId) {
  if (!userId) return null;
  const row = db.prepare("SELECT * FROM profiles WHERE id = ?").get(userId);
  return row || null;
}

/**
 * Zorg dat er een profiel bestaat voor deze gebruiker.
 *
 * Accounts worden bij Supabase Auth aangemaakt; het profiel met de gemeente
 * staat in onze eigen database. De server maakt het profiel daarom zelf aan
 * op basis van de metadata van de signup, zodat de gemeente ook voor een
 * nieuwe gebruiker meteen vastligt en niet door de client gezet hoeft te
 * worden.
 */
export function ensureProfile(user) {
  const existing = loadProfile(user.id);
  if (existing) return existing;

  const meta = (user && user.user_metadata) || {};

  // Zelf te kiezen accounttypes: 'burger', 'raadslid' en 'griffier'.
  // 'admin' en 'moderator' worden door een beheerder toegewezen, niet door
  // de signup.  De frontend stuurt de gekozen rol ongewijzigd mee, dus een
  // geldige keuze mag hier niet stilzwijgend worden vervangen.
  let userRole = "burger";
  if (SELF_SERVICE_ROLES.includes(meta.user_role)) userRole = meta.user_role;

  const gemeente = normalizeMunicipality(meta.gemeente);

  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR IGNORE INTO profiles (" +
      "id, username, full_name, display_name, user_role, gemeente, party_name," +
      " terms_accepted, profile_completed, motion_submissions_this_month," +
      " account_status, is_admin, created_at, updated_at" +
      ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    user.id,
    meta.username || null,
    meta.full_name || null,
    meta.full_name || null,
    userRole,
    gemeente ? gemeente.name : null,
    meta.party_name || null,
    meta.terms_accepted ? 1 : 0,
    meta.profile_completed ? 1 : 0,
    0,
    "active",
    0,
    now,
    now,
  );

  return loadProfile(user.id);
}

export function isAdmin(profile) {
  if (!profile) return false;
  return !!profile.is_admin;
}

/** Moderators mogen gebruikers beheren, maar geen gemeenten of rollen. */
export function isModerator(profile) {
  if (!profile) return false;
  if (profile.is_admin) return false;
  return profile.user_role === "moderator";
}
