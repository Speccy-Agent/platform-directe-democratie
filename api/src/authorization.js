// Server-side autorisatie voor alle schrijfacties.
//
// De regel is simpel: een gebruiker hoort bij precies één gemeente
// (profiles.gemeente) en mag daarom alleen handelen binnen die gemeente.
// De client wordt niet vertrouwd: user_id, gemeente en de te raken
// records worden altijd server-side afgeleid.
//
// Overzicht per tabel:
//
//   profiles            - alleen je eigen profiel; admin mag alles,
//                         moderator mag alleen account_status/verificatie
//   motions             - aanmaken mag iedereen (gemeente wordt server-side
//                         vastgezet op je eigen gemeente); bewerken en
//                         verwijderen is voorbehouden aan admin
//   motion_votes        - je eigen stem, en alleen op een motie van je
//                         eigen gemeente
//   motion_comments     - je eigen reactie, alleen op een motie van je
//                         eigen gemeente
//   motion_signatures   - je eigen handtekening, alleen op een burgerinitiatief
//                         van je eigen gemeente
//   comment_upvotes     - je eigen likes, op reacties van je eigen gemeente
//   motion_attachments  - bijlagen bij een motie van je eigen gemeente
//   notifications       - alleen je eigen meldingen
//   user_activities     - alleen je eigen activiteiten
//   gemeenten,          - alleen lezen; de import schrijft rechtstreeks
//   gemeente_moties        naar de database
//   site_images         - alleen admin
//   dao_*               - de DAO-module (community-owned besluitvorming).
//                         Schrijfacties lopen uitsluitend via de
//                         dao_*-rpc-endpoints (zie dao.js), zodat de
//                         tellers, het quorum en de limieten in één
//                         transactie kloppen. Rechtstreeks schrijven via
//                         /api/q/ is daarom geblokkeerd.

import { db } from "./db.js";
import { fetchRows } from "./query.js";
import { normalizeMunicipality, municipalityNameVariants } from "./municipalities.js";
import { SELF_SERVICE_ROLES } from "./auth.js";
import { isEmailVerified } from "./auth_local.js";

export class AuthzError extends Error {
  constructor(message, status = 403) {
    super(message);
    this.status = status;
  }
}

const MAX_MOTIONS_PER_MONTH = 3;

// --------------------------------------------------------------- Motietypes
//
// De client levert het type van een motie niet meer. De server leidt het
// af uit de rol van het geauthenticeerde account, zodat niemand met
// devtools een ander type kan opgeven.
//
//   burger               -> burgermotie
//   raadslid, griffier   -> raadsmotie
//   moderator, beheerder  -> zelf kiezen, maar alleen uit de types die de
//                           app kent (het archief schrijft "Motie" en
//                           "Amendement", de app de drie kleine types)

/** De types die de app zelf schrijft. */
const APP_MOTION_TYPES = ["burgermotie", "raadsmotie", "burgerinitiatief"];

/**
 * De motietypes die een bevestigd e-mailadres vereisen.
 *
 * Het gaat om de types die een burger zelf indient. Een beheerder of
 * moderator mag die types ook kiezen, maar die wordt niet geblokkeerd:
 * de rol is dan al een toelating.
 */
const BURGER_MOTIE_TYPES = new Set(["burgermotie", "burgerinitiatief"]);

/**
 * De tabellen waarmee je meedoet aan het gesprek: reageren, liken,
 * stemmen en ondertekenen.
 *
 * Die staan achter een bevestigd e-mailadres. Een e-mailadres is het
 * enige dat bewijst dat er een echt mens achter een reactie zit, en
 * juist bij deze handelingen wordt een reactie publiekelijk zichtbaar
 * voor andere burgers.
 *
 * Lezen blijft altijd mogelijk, en ook het verwijderen van je eigen
 * reactie of stem: daar loop je niet in vast.
 */
const PARTICIPATION_TABLES = new Set([
  "motion_votes",
  "motion_comments",
  "motion_signatures",
  "comment_upvotes",
  "comment_downvotes",
]);

/**
 * Controleert of een account mag meedoen aan het gesprek.
 *
 * Reageren, liken, stemmen en ondertekenen staan achter een
 * bevestigd e-mailadres. Het adres is het enige dat bewijst dat er een
 * echt mens achter een reactie zit, en juist bij deze handelingen
 * wordt iets publiekelijk zichtbaar voor andere burgers.
 *
 * Beheerders en moderators worden niet geblokkeerd: hun rol is dan al
 * een toelating, net als bij het indienen van een burgermotie.
 */
export function assertParticipationAllowed(ctx, bericht) {
  if (ctx && ctx.service) return;
  if (!ctx || !ctx.user) throw new AuthzError("Niet ingelogd", 401);
  if (ctx.isAdmin || ctx.isModerator) return;
  if (isEmailVerified(ctx.user.id)) return;

  throw new AuthzError(
    bericht ||
      "Bevestig eerst je e-mailadres om te reageren, te liken of te stemmen. " +
        "Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.",
    403,
  );
}

/** Het type dat bij de rol van het account hoort. */
const MOTION_TYPE_BY_ROLE = {
  burger: "burgermotie",
  raadslid: "raadsmotie",
  griffier: "raadsmotie",
};

/**
 * Bepaal het type van een ingediende motie.
 *
 * Bij een burger, raadslid of griffier wint de rol: de clientwaarde
 * wordt genegeerd. Beheerders en moderators mogen zelf kiezen, maar dan
 * alleen uit de types die de database kent.
 */
function resolveMotionType(ctx, requested) {
  // Beheerders en moderators werken voor de gemeente en mogen zelf
  // kiezen. Hun accounttype zegt niets over de motie.
  if (ctx.isAdmin || ctx.isModerator) {
    return resolveFreeMotionType(requested);
  }

  const role = String(
    (ctx.profile && ctx.profile.user_role) || "",
  ).toLowerCase();

  const vastgelegd = MOTION_TYPE_BY_ROLE[role];
  if (vastgelegd) return vastgelegd;

  return resolveFreeMotionType(requested);
}

/** Het type dat een beheerder of moderator zelf kiest, begrensd door de database. */
function resolveFreeMotionType(requested) {
  const gevraagd = String(requested || "").trim();
  if (!gevraagd) return APP_MOTION_TYPES[0];

  const toegestaan = [...APP_MOTION_TYPES, "Motie", "Amendement"];
  const match = toegestaan.find((t) => t.toLowerCase() === gevraagd.toLowerCase());
  return match || APP_MOTION_TYPES[0];
}

// --------------------------------------------------------------- DAO
//
// Limieten en regels voor de DAO-module. De peiling is: max 3 nieuwe
// ideeën per dag en max 10 per week (rolgende vensters van 24 uur en
// 7 dagen). Beheerder, moderator en de interne service zijn niet beperkt.

export const DAO_IDEEN_PER_DAG = 3;
export const DAO_IDEEN_PER_WEEK = 10;

export const DAO_IDE_STATUS = [
  "open",
  "gesloten",
  "doorgangen",
  "afgewezen",
  "geimplementeerd",
];
export const DAO_KEUZE = ["voor", "tegen", "onthouden"];
export const DAO_TAAK_STATUS = ["open", "bijzijnder", "klaar", "afgewezen"];
export const DAO_RICHTING = ["up", "down"];
/** Rollen die taken en beheerder-comments mogen schrijven. */
export const DAO_BEHEERDER_ROLLEN = ["admin", "beheerder", "agent"];

const DAO_MAX_TITEL = 200;
const DAO_MAX_BODY = 5000;
const DAO_MAX_DEADLINE_DAYS = 365;
const DAY_MS = 24 * 3600 * 1000;

function daoTrim(value) {
  return typeof value === "string" ? value.trim() : "";
}

/** Schrijven kan alleen met een ingelogde gebruiker of de interne service. */
export function assertDaoWriter(ctx) {
  if (ctx && ctx.service) return;
  if (!ctx || !ctx.user) throw new AuthzError("Niet ingelogd", 401);
}

/** Taken beheren en beheerder-comments schrijven: beheerder, agent of service. */
export function assertDaoBeheerder(ctx) {
  if (ctx && ctx.service) return;
  assertDaoWriter(ctx);
  if (ctx.isAdmin) return;
  const role = ctx.profile && ctx.profile.user_role;
  if (role && DAO_BEHEERDER_ROLLEN.includes(role)) return;
  throw new AuthzError("Dit is alleen voor beheerders of de agent.", 403);
}

/** Is de gebruiker de maker van dit idee? */
export function isIdeeMaker(ctx, idee) {
  return !!(ctx && ctx.user && idee && idee.user_id === ctx.user.id);
}

/**
 * Limieten per dag en per week voor het indienen van ideeën.
 * Telt de ideeën van dezelfde gebruiker in de rolgende vensters.
 */
export function enforceDaoIdeeLimit(ctx) {
  if (!ctx || !ctx.user) return;
  if (ctx.isAdmin || ctx.service) return;
  if (ctx.profile && DAO_BEHEERDER_ROLLEN.includes(ctx.profile.user_role)) return;

  const now = Date.now();
  const day = db
    .prepare(
      "SELECT COUNT(*) AS n FROM dao_ideeen WHERE user_id = ? AND created_at >= ?",
    )
    .get(ctx.user.id, new Date(now - DAY_MS).toISOString());
  if (Number(day.n) >= DAO_IDEEN_PER_DAG) {
    throw new AuthzError(
      "Je kunt maximaal " +
        DAO_IDEEN_PER_DAG +
        " ideeën per dag indienen.",
      429,
    );
  }

  const week = db
    .prepare(
      "SELECT COUNT(*) AS n FROM dao_ideeen WHERE user_id = ? AND created_at >= ?",
    )
    .get(ctx.user.id, new Date(now - 7 * DAY_MS).toISOString());
  if (Number(week.n) >= DAO_IDEEN_PER_WEEK) {
    throw new AuthzError(
      "Je kunt maximaal " +
        DAO_IDEEN_PER_WEEK +
        " ideeën per week indienen.",
      429,
    );
  }
}

/**
 * Valideer en normaliseer een nieuw idee.
 * Geeft de velden terug die de server opslaat; user_id komt uit het token.
 */
export function authorizeDaoCreateIdee(ctx, input) {
  assertDaoWriter(ctx);
  // Een community-idee is het equivalent van een burgermotie: iemand
  // erkt openbaar mee voor. Daarom ook hier een bevestigd e-mailadres.
  assertParticipationAllowed(
    ctx,
    "Bevestig eerst je e-mailadres om een idee in te dienen. " +
      "Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.",
  );
  const source = input || {};

  const titel = daoTrim(source.titel);
  if (!titel) throw new AuthzError("Een idee heeft een titel nodig.", 400);
  if (titel.length > DAO_MAX_TITEL) {
    throw new AuthzError("De titel is te lang (max. " + DAO_MAX_TITEL + " tekens).", 400);
  }

  const body = daoTrim(source.body);
  if (!body) throw new AuthzError("Leg je idee uit.", 400);
  if (body.length > DAO_MAX_BODY) {
    throw new AuthzError("De tekst is te lang (max. " + DAO_MAX_BODY + " tekens).", 400);
  }

  let quorum = Number(source.quorum);
  if (!Number.isFinite(quorum)) quorum = 10;
  quorum = Math.floor(quorum);
  if (quorum < 1 || quorum > 1000) {
    throw new AuthzError("Het quorum moet tussen 1 en 1000 liggen.", 400);
  }

  let drempel = Number(source.drempel_pct);
  if (!Number.isFinite(drempel)) drempel = 50;
  drempel = Math.floor(drempel);
  if (drempel < 1 || drempel > 100) {
    throw new AuthzError("De drempel moet tussen 1 en 100 procent liggen.", 400);
  }

  let deadline = null;
  if (source.deadline) {
    const parsed = new Date(source.deadline);
    if (isNaN(parsed.getTime())) {
      throw new AuthzError("De deadline is geen geldige datum.", 400);
    }
    if (parsed.getTime() <= Date.now()) {
      throw new AuthzError("De deadline moet in de toekomst liggen.", 400);
    }
    if (parsed.getTime() > Date.now() + DAO_MAX_DEADLINE_DAYS * DAY_MS) {
      throw new AuthzError(
        "De deadline kan maximaal een jaar in de toekomst liggen.",
        400,
      );
    }
    deadline = parsed.toISOString();
  }

  enforceDaoIdeeLimit(ctx);

  return { titel, body, quorum, drempel_pct: drempel, deadline };
}

/** Mag er op dit idee gestemd worden? */
export function authorizeDaoVote(ctx, idee, keuze) {
  assertDaoWriter(ctx);
  // Meedoen aan het gesprek (stemmen, reageren, liken) vereist een
  // bevestigd e-mailadres, ook in de community-module.
  assertParticipationAllowed(ctx);
  if (!idee) throw new AuthzError("Dit idee bestaat niet.", 404);
  if (!DAO_KEUZE.includes(keuze)) {
    throw new AuthzError("Kies voor, tegen of onthouden.", 400);
  }
  if (idee.status !== "open") {
    throw new AuthzError("Over dit idee kan niet meer gestemd worden.", 409);
  }
  if (idee.deadline && new Date(idee.deadline).getTime() < Date.now()) {
    throw new AuthzError("De stemming is afgelopen.", 409);
  }
}

/** Mag er een commentaar bij dit idee? */
export function authorizeDaoComment(ctx, idee, parent, body) {
  assertDaoWriter(ctx);
  assertParticipationAllowed(ctx);
  if (!idee) throw new AuthzError("Dit idee bestaat niet.", 404);
  const text = daoTrim(body);
  if (!text) throw new AuthzError("Een commentaar kan niet leeg zijn.", 400);
  if (text.length > DAO_MAX_BODY) {
    throw new AuthzError(
      "Het commentaar is te lang (max. " + DAO_MAX_BODY + " tekens).",
      400,
    );
  }
  if (parent && parent.idee_id !== idee.id) {
    throw new AuthzError("Die reactie hoort bij een ander idee.", 400);
  }
  return text;
}

/** Mag er op dit commentaar gestemd worden? */
export function authorizeDaoCommentVote(ctx, comment, richting, opties) {
  assertDaoWriter(ctx);
  if (!comment) throw new AuthzError("Dit commentaar bestaat niet.", 404);
  if (!DAO_RICHTING.includes(richting)) {
    throw new AuthzError("De richting moet up of down zijn.", 400);
  }
  // Een eigen stem intrekken mag altijd: opruimen is geen meedoen.
  // Een nieuwe of gewijzigde stem wel.
  if (!opties || !opties.intrekken) {
    assertParticipationAllowed(ctx);
  }
}

/**
 * Mag de stemming van dit idee gesloten worden?
 *
 * Iedereen mag sluiten als het quorum gehaald is én de deadline verstreken
 * is. De maker en beheerders mogen ook tussentijds sluiten (bijvoorbeeld
 * omdat het idee is ingehaald).
 */
export function authorizeDaoClose(ctx, idee, telling) {
  assertDaoWriter(ctx);
  if (!idee) throw new AuthzError("Dit idee bestaat niet.", 404);
  if (idee.status !== "open") {
    throw new AuthzError("Deze stemming is al gesloten.", 409);
  }

  const cast = Number(telling.voor) + Number(telling.tegen);
  const quorum = Number(idee.quorum) || 0;
  const deadlinePassed = idee.deadline
    ? new Date(idee.deadline).getTime() < Date.now()
    : false;
  const quorumGehaald = cast >= quorum;
  const beheerder =
    !!(ctx.isAdmin ||
      (ctx.profile && DAO_BEHEERDER_ROLLEN.includes(ctx.profile.user_role)));
  const maker = isIdeeMaker(ctx, idee);

  if (!(quorumGehaald && deadlinePassed) && !maker && !beheerder) {
    throw new AuthzError(
      "De stemming kan pas gesloten worden als het quorum gehaald is " +
        "en de deadline verstreken is.",
      403,
    );
  }

  return { cast, quorum, quorumGehaald, deadlinePassed, beheerder, maker };
}

/** Taken aanmaken of bijwerken: alleen beheerder, agent of service. */
export function authorizeDaoTask(ctx, data) {
  assertDaoBeheerder(ctx);
  const status = data && data.status;
  if (status !== undefined && status !== null && !DAO_TAAK_STATUS.includes(status)) {
    throw new AuthzError(
      "De status van een taak moet zijn: " + DAO_TAAK_STATUS.join(", ") + ".",
      400,
    );
  }
}

// Velden die een gebruiker zelf mag zetten op zijn eigen profiel.
const SELF_PROFILE_FIELDS = new Set([
  "username",
  "full_name",
  "display_name",
  "display_name_updated_at",
  "bio",
  "bio_updated_at",
  "gemeente",
  "gemeente_changed_at",
  "phone_number",
  "date_of_birth",
  "profile_slug",
  "city",
  "postal_code",
  "street_address",
  "nickname",
  "party_name",
  "account_type_description",
  "bluesky_handle",
  "mastodon_handle",
  "twitter_handle",
  "linkedin_handle",
  "linkedin_profile_url",
  "notification_preferences",
  "privacy_settings",
  "terms_accepted",
  "avatar_url",
  "profile_completed",
]);

// Velden die een moderator op andermans profiel mag zetten.
const MODERATOR_PROFILE_FIELDS = new Set([
  "account_status",
  "blocked_at",
  "blocked_reason",
  "verification_status",
  "verification_email_sent_at",
]);

// Alleen admin mag deze velden zetten.
const ADMIN_ONLY_PROFILE_FIELDS = new Set([
  "is_admin",
  "user_role",
  "motion_submissions_this_month",
  "last_motion_submission_reset",
  "phone_verified",
  "verification_document_url",
  "profile_completed",
]);

/** Tabellen waarvan een rij aan een gebruiker toebehoort via user_id. */
const OWNED_TABLES = {
  motion_votes: "user_id",
  motion_comments: "user_id",
  motion_signatures: "user_id",
  motion_takeups: "user_id",
  comment_upvotes: "user_id",
  comment_downvotes: "user_id",
  notifications: "user_id",
  user_activities: "user_id",
};

/** Tabellen die alleen door admin beheerd mogen worden. */
const ADMIN_ONLY_TABLES = new Set([
  "motions",
  "gemeenten",
  "gemeente_moties",
  "site_images",
]);

/** Zelfbedieningstabel: de client bepaalt de rij, de server controleert de grens. */
const GEMEENTE_BOUND_TABLES = new Set([
  "motion_votes",
  "motion_comments",
  "motion_signatures",
  "motion_takeups",
  "comment_upvotes",
  "comment_downvotes",
  "motion_attachments",
]);

/** Fallback: vergelijk twee gemeente-strings zonder de canonieke lijst. */
function looseMunicipalityKey(value) {
  return String(value == null ? "" : value)
    .replace(/^gemeente\s+/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

/** De slug van de gemeente van een gebruiker, of null. */
export function profileMunicipalitySlug(profile) {
  if (!profile || !profile.gemeente) return null;
  const m = normalizeMunicipality(profile.gemeente);
  if (m) return m.slug;
  return null;
}

/**
 * De gemeente van een motie. Ondersteunt zowel de `motions`-catalogus
 * (tekst in de kolom gemeente) als de `gemeente_moties`-catalogus (slug).
 */
export function motionMunicipality(motionId) {
  if (!motionId) return null;

  const motion = db
    .prepare("SELECT id, gemeente FROM motions WHERE id = ?")
    .get(motionId);
  if (motion) {
    const m = normalizeMunicipality(motion.gemeente);
    if (m) return { slug: m.slug, name: m.name };
    const key = looseMunicipalityKey(motion.gemeente);
    return key ? { slug: key, name: motion.gemeente } : null;
  }

  const gm = db
    .prepare("SELECT notubiz_id, gemeente_slug, gemeente FROM gemeente_moties WHERE notubiz_id = ?")
    .get(motionId);
  if (gm) {
    const m = normalizeMunicipality(gm.gemeente_slug) || normalizeMunicipality(gm.gemeente);
    if (m) return { slug: m.slug, name: m.name };
    const key = looseMunicipalityKey(gm.gemeente_slug || gm.gemeente);
    return key ? { slug: key, name: gm.gemeente } : null;
  }

  return null;
}

/** De gemeente van een reactie (via de motie waar de reactie bij hoort). */
function commentMunicipality(commentId) {
  const row = db
    .prepare("SELECT motion_id FROM motion_comments WHERE id = ?")
    .get(commentId);
  return row ? motionMunicipality(row.motion_id) : null;
}

/** Krijgt de gebruiker bij deze gemeente? */
function sameTown(userSlug, targetSlug) {
  if (!userSlug || !targetSlug) return false;
  return userSlug === targetSlug;
}

/**
 * Handhaaf de 30-dagenregel voor het wijzigen van de eigen gemeente.
 * Geeft de nieuwe gemeente_changed_at terug, of null als het niet mag.
 */
function checkGemeenteChangeAllowed(profile, newSlug) {
  const current = profileMunicipalitySlug(profile);
  if (current === newSlug) return { ok: true, changedAt: profile.gemeente_changed_at };

  const last = profile.gemeente_changed_at ? new Date(profile.gemeente_changed_at).getTime() : 0;
  const elapsed = Date.now() - last;
  const days = 30 * 24 * 3600 * 1000;
  if (last && elapsed < days) {
    const wachten = Math.ceil((days - elapsed) / (24 * 3600 * 1000));
    throw new AuthzError(
      "Je kunt je gemeente nog " + wachten + " dag(en) niet wijzigen. " +
        "Dat kan één keer per 30 dagen.",
    );
  }
  return { ok: true, changedAt: new Date().toISOString() };
}

/** Maak een lijst van de data-objecten uit een spec. */
function rowsOf(spec) {
  if (!spec.data) return [];
  return Array.isArray(spec.data) ? spec.data : [spec.data];
}

/**
 * Zet de limiet per maand voor het indienen van moties.
 * Telers en moderatoren zijn onbeperkt.
 */
function enforceMotionLimit(ctx) {
  if (ctx.isAdmin || ctx.isModerator) return;

  const profile = ctx.profile;
  const month = new Date().toISOString().slice(0, 7);
  const lastReset = profile.last_motion_submission_reset
    ? String(profile.last_motion_submission_reset).slice(0, 7)
    : null;
  let count = Number(profile.motion_submissions_this_month) || 0;

  if (lastReset !== month) {
    count = 0;
    db.prepare(
      "UPDATE profiles SET last_motion_submission_reset = ?, motion_submissions_this_month = 0, updated_at = ? WHERE id = ?",
    ).run(new Date().toISOString(), new Date().toISOString(), ctx.user.id);
  }

  if (count >= MAX_MOTIONS_PER_MONTH) {
    throw new AuthzError(
      "Je hebt deze maand al " +
        MAX_MOTIONS_PER_MONTH +
        " moties ingediend. Volgende maand kan het weer.",
    );
  }

  db.prepare(
    "UPDATE profiles SET motion_submissions_this_month = ?, updated_at = ? WHERE id = ?",
  ).run(count + 1, new Date().toISOString(), ctx.user.id);
  ctx.profile.motion_submissions_this_month = count + 1;
}

/**
 * Controleer of een gebruiker binnen zijn eigen gemeente mag handelen.
 */
function assertSameMunicipality(ctx, target, what) {
  if (ctx.isAdmin) return;

  const userSlug = profileMunicipalitySlug(ctx.profile);
  if (!userSlug) {
    throw new AuthzError(
      "Je profiel heeft nog geen gemeente. Vul je profiel eerst aan.",
    );
  }
  if (!target) {
    throw new AuthzError("Die motie bestaat niet meer.", 404);
  }
  if (!sameTown(userSlug, target.slug)) {
    throw new AuthzError(
      "Je kunt alleen " + what + " binnen je eigen gemeente (" + ctx.profile.gemeente + ").",
    );
  }
}

// De leesroute heeft ook een scope. Zonder deze afdwinging leest iedere
// gebruiker alle moties, ook die van een andere gemeente.
//
//   motions              - de platformmoties zelf
//   motion_votes         - de stemmen bij een motie
//   motion_comments      - de reacties bij een motie
//   motion_signatures    - de handtekeningen bij een burgerinitiatief
//   motion_attachments   - de bijlagen bij een motie
//   comment_upvotes      - de likes op een reactie
//   comment_downvotes    - de dislikes op een reactie
//
// De afgeleide lijsten volgen de moedermotie; anders is de scope op de
// hoofdlijst via een reactielijst te omzeilen.
const SCOPE_BY_MOTION = new Set([
  "motion_votes",
  "motion_comments",
  "motion_signatures",
  "motion_takeups",
  "motion_attachments",
]);
const SCOPE_BY_COMMENT = new Set(["comment_upvotes", "comment_downvotes"]);

/**
 * Het gemeentelijke archief. Hier staat de slug, niet de naam, dus deze
 * tabel krijgt een eigen scope op `gemeente_slug`.
 */
const SCOPE_BY_SLUG = new Set(["gemeente_moties"]);

/**
 * De profielvelden die iedereen mag zien.
 *
 * De publieke profielpagina, de hoverkaarten en de reactielijsten laten
 * deze velden zien. De rest (telefoonnummer, geboortedatum, adres,
 * notificatievoorkeuren, verificatiestatus) blijft privé: alleen het
 * eigen profiel mag die lezen, en beheerders en moderators krijgen ze
 * in de beheerdersweergave.
 */
export const PUBLIC_PROFILE_COLUMNS = [
  "id",
  "username",
  "display_name",
  "full_name",
  "avatar_url",
  "bio",
  "gemeente",
  "user_role",
  "party_name",
  "profile_slug",
  "created_at",
  "updated_at",
  "bluesky_handle",
  "mastodon_handle",
  "twitter_handle",
  "linkedin_handle",
  "is_admin",
];

/**
 * De beperking voor het lezen van profielen.
 *
 * Drie situaties:
 *   - beheerder of moderator: alle velden van alle profielen;
 *   - een gewone gebruiker: alle velden van het EIGEN profiel en alleen
 *     de publieke velden van andermans profielen;
 *   - een anonieme bezoeker: alleen de publieke velden.
 *
 * Dit is een kolombeperking, geen rijbeperking. De SQL-laag zet de
 * privévelden op NULL, behalve op de eigen profielrij.
 */
export function profileReadScope(ctx) {
  const privileged = ctx && (ctx.isAdmin || ctx.isModerator);
  if (privileged) return null;
  const open = new Set(PUBLIC_PROFILE_COLUMNS);
  const eigenId = ctx && ctx.profile ? ctx.profile.id : null;
  return { columns: { open, eigenId } };
}

/** Alle tabellen waarop de leesroute een scope afdwingt. */
export const SCOPED_READ_TABLES = new Set([
  "motions",
  "notifications",
  ...SCOPE_BY_MOTION,
  ...SCOPE_BY_COMMENT,
  ...SCOPE_BY_SLUG,
]);

/**
 * Alle schrijfwijzen van de gemeente van het profiel, in kleine letters.
 *
 * "Venlo", "Gemeente Venlo" en "venlo" zijn dezelfde gemeente; zonder deze
 * lijst zou een gebruiker een leeg archief zien.
 */
function scopeVariants(gemeente) {
  const m = normalizeMunicipality(gemeente);
  if (!m) return [];
  const out = new Set();
  for (const v of municipalityNameVariants(m.name)) out.add(String(v).toLowerCase());
  out.add(m.slug);
  return [...out];
}

/**
 * De scope van een leesverzoek.
 *
 * Geeft null terug als er geen beperking geldt (beheerder, anonieme
 * bezoeker of een tabel die niet gemeentegebonden is), en anders een
 * SQL-fragment met de parameters, dat de server aan de WHERE-clausule
 * toevoegt. De client kan dit niet weglaten.
 */
export function readScope(table, ctx) {
  if (!ctx || !ctx.profile) return null;

  // Meldingen zijn persoonlijk: niemand leest de meldingen van een
  // ander, ook een beheerder niet. De app vraagt ze per eigen id op.
  if (table === "notifications") {
    return { sql: '"user_id" = ?', params: [ctx.profile.id] };
  }

  if (ctx.isAdmin || ctx.isModerator) return null;
  // Alleen de rollen die zelfstandig deelnemen aan het platform worden
  // beperkt. Een beheerder of agent ziet alles.
  if (!SELF_SERVICE_ROLES.includes(ctx.profile.user_role)) return null;

  const scoped =
    table === "motions" ||
    SCOPE_BY_MOTION.has(table) ||
    SCOPE_BY_COMMENT.has(table) ||
    SCOPE_BY_SLUG.has(table);
  if (!scoped) return null;

  const variants = scopeVariants(ctx.profile.gemeente);
  // Zonder gemeente op het profiel zien we niets uit een andere gemeente.
  if (!variants.length) return { sql: "0 = 1", params: [] };

  const placeholders = variants.map(() => "?").join(", ");
  const gemeente = `LOWER("gemeente") IN (${placeholders})`;

  if (table === "motions") return { sql: gemeente, params: variants };

  // Het archief draagt de slug; de naam is er niet altijd.
  if (SCOPE_BY_SLUG.has(table)) {
    const slug = normalizeMunicipality(ctx.profile.gemeente).slug;
    return { sql: `LOWER("gemeente_slug") = ?`, params: [slug] };
  }

  // De afgeleide lijsten hangen aan een motie. Een motie bestaat in twee
  // vormen: de platformrij (id "nb-<notubiz_id>") en de archiefrij
  // (notubiz_id). Beide tellen mee, anders zou een reactie op een
  // archiefmotie buiten de scope vallen.
  const slug = normalizeMunicipality(ctx.profile.gemeente).slug;
  const platformMoeder = `(SELECT id FROM motions WHERE ${gemeente})`;
  const archiefMoeder = `(SELECT notubiz_id FROM gemeente_moties WHERE gemeente_slug = ?)`;

  if (SCOPE_BY_MOTION.has(table)) {
    return {
      sql: `"motion_id" IN ${platformMoeder} OR "motion_id" IN ${archiefMoeder}`,
      params: [...variants, slug],
    };
  }
  return {
    sql:
      `"comment_id" IN (SELECT id FROM motion_comments ` +
      `WHERE "motion_id" IN ${platformMoeder} OR "motion_id" IN ${archiefMoeder})`,
    params: [...variants, slug],
  };
}

/**
 * Handhaaf de autorisatie voor één schrijfactie.
 *
 * Geeft de (eventueel aangepaste) spec terug. Werpt een AuthzError op
 * als de actie niet is toegestaan.
 */
export function authorizeWrite(table, spec, ctx) {
  const op = spec.op || "select";
  const rows = rowsOf(spec);
  const now = new Date().toISOString();

  // De DAO-tabellen hebben eigen regels (quorum, tellers, limieten) en
  // lopen daarom via de dao_*-rpc-endpoints, niet via /api/q/.
  if (typeof table === "string" && table.startsWith("dao_")) {
    throw new AuthzError(
      "DAO-schrijfacties lopen via de dao_*-rpc-endpoints.",
      403,
    );
  }

  // ---------------------------------------------------------- insert/upsert
  if (op === "insert" || op === "upsert") {
    if (!rows.length) throw new AuthzError("Geen data om op te slaan", 400);

    for (const row of rows) {
      switch (table) {
        case "profiles": {
          if (row.id && row.id !== ctx.user.id && !ctx.isAdmin) {
            throw new AuthzError("Je kunt alleen je eigen profiel opslaan.");
          }
          if (!ctx.isAdmin) {
            for (const field of Object.keys(row)) {
              if (field === "id") continue;
              if (ADMIN_ONLY_PROFILE_FIELDS.has(field)) {
                throw new AuthzError("Je kunt dit veld niet zelf wijzigen.");
              }
              if (!SELF_PROFILE_FIELDS.has(field)) {
                throw new AuthzError("Je kunt dit veld niet zelf wijzigen.");
              }
            }
          }
          break;
        }

        case "motions": {
          // Het type komt niet van de client: de server leidt het af uit
          // de rol van het account. Een burgeraccount kan dus alleen een
          // burgermotie indienen, ook als de browser iets anders
          // meestuurt.
          row.type = resolveMotionType(ctx, row.type);

          // Een burgermotie mag alleen van een account met een
          // bevestigd e-mailadres. Raadsleden, griffiers, moderators en
          // beheerders worden hier niet geblokkeerd: die mogen zelf een
          // type kiezen en hebben hun eigen rol als toelating.
          if (
            BURGER_MOTIE_TYPES.has(String(row.type || "").toLowerCase()) &&
            !ctx.isAdmin &&
            !ctx.isModerator &&
            !isEmailVerified(ctx.user && ctx.user.id)
          ) {
            throw new AuthzError(
              "Bevestig eerst je e-mailadres om een burgermotie in te dienen. " +
                "Je kunt de bevestigingsmail opnieuw aanvragen in je profiel.",
              403,
            );
          }

          if (row.type !== "burgerinitiatief") {
            row.required_signatures = null;
          }

          // De eigenaar komt uit het token, nooit uit de client. Anders
          // zou iemand een motie op een ander account kunnen hangen en zo
          // diegene de notificaties ontvangen.
          //
          // Platformmoties (id 'nb-<notubiz_id>') hebben geen
          // burger-eigenaar: die worden door de beheerder ingevoerd en
          // zijn gemeentelijk, niet van een account.
          if (ctx.isAdmin) {
            row.user_id = null;
            break;
          }
          row.user_id = ctx.user.id;
          // De gemeente komt niet van de client: die volgt uit het profiel.
          const slug = profileMunicipalitySlug(ctx.profile);
          if (!slug) {
            throw new AuthzError(
              "Je profiel heeft nog geen gemeente. Vul je profiel eerst aan.",
            );
          }
          const m = normalizeMunicipality(slug);
          row.gemeente = m ? m.name : ctx.profile.gemeente;
          if (row.author !== undefined) {
            row.author = ctx.profile.display_name || ctx.profile.full_name || row.author;
          }
          if (row.submitter_name !== undefined) {
            row.submitter_name =
              ctx.profile.display_name || ctx.profile.full_name || row.submitter_name;
          }
          break;
        }

        case "motion_votes":
        case "motion_comments":
        case "motion_signatures":
        case "comment_upvotes":
        case "comment_downvotes": {
          // Meedoen aan het gesprek (reageren, liken, stemmen,
          // ondertekenen) vereist een bevestigd e-mailadres. Zie
          // PARTICIPATION_TABLES.
          assertParticipationAllowed(ctx);
          // user_id komt van het token, nooit van de client.
          row.user_id = ctx.user.id;
          break;
        }

        case "motion_takeups": {
          // Alleen een raadslid kan een motie oppakken voor de echte
          // raadsvergadering. De rol en de partij komen uit het profiel,
          // nooit uit de client.
          const rol = String((ctx.profile && ctx.profile.user_role) || "").toLowerCase();
          if (!ctx.isAdmin && rol !== "raadslid") {
            throw new AuthzError(
              "Alleen raadsleden kunnen een motie oppakken voor de raadsvergadering.",
              403,
            );
          }
          // Alleen burgermoties: archiefmoties en raadsmoties zijn al
          // behandeld of ingediend door de raad zelf.
          const bronMotie = db
            .prepare("SELECT type FROM motions WHERE id = ?")
            .get(row.motion_id);
          if (!bronMotie) {
            throw new AuthzError("Die motie bestaat niet meer.", 404);
          }
          if (String(bronMotie.type || "").toLowerCase() !== "burgermotie") {
            throw new AuthzError(
              "Alleen burgermoties kunnen door een raadslid worden opgepakt.",
              403,
            );
          }
          row.user_id = ctx.user.id;
          row.party_name = (ctx.profile && ctx.profile.party_name) || null;
          row.council_member_name =
            (ctx.profile && (ctx.profile.display_name || ctx.profile.full_name || ctx.profile.username)) ||
            null;
          const bestaand = db
            .prepare("SELECT id FROM motion_takeups WHERE motion_id = ? AND user_id = ?")
            .get(row.motion_id, ctx.user.id);
          if (bestaand) {
            throw new AuthzError("Je hebt deze motie al opgepakt.", 409);
          }
          break;
        }

        case "notifications":
        case "user_activities": {
          // user_id komt van het token, nooit van de client.
          row.user_id = ctx.user.id;
          break;
        }

        case "motion_attachments": {
          break;
        }

        case "site_images":
        case "gemeenten":
        case "gemeente_moties": {
          throw new AuthzError("Je hebt hier geen rechten voor.");
        }

        default:
          throw new AuthzError("Je hebt hier geen rechten voor.");
      }
    }

    // Gemeentegrens voor de gemeentegebonden tabellen.
    if (GEMEENTE_BOUND_TABLES.has(table)) {
      for (const row of rows) {
        if (table === "motion_attachments") {
          const target = motionMunicipality(row.motion_id);
          assertSameMunicipality(ctx, target, "bijlagen toevoegen");
          continue;
        }
        if (table === "comment_upvotes" || table === "comment_downvotes") {
          const target = commentMunicipality(row.comment_id);
          assertSameMunicipality(ctx, target, "reacties liken");
          continue;
        }
        const target = motionMunicipality(row.motion_id);
        assertSameMunicipality(ctx, target, "reageren op moties");
      }
    }

    // Een tweede handtekening voor dezelfde motie is een conflict.
    if (table === "motion_signatures") {
      for (const row of rows) {
        const existing = db
          .prepare("SELECT id FROM motion_signatures WHERE motion_id = ? AND user_id = ?")
          .get(row.motion_id, ctx.user.id);
        if (existing) {
          throw new AuthzError(
            "Je hebt dit burgerinitiatief al ondertekend",
            409,
          );
        }
      }
    }

    // Een stem per (motie, gebruiker): vervang de bestaande stem.
    if (table === "motion_votes" && (op === "insert" || op === "upsert")) {
      for (const row of rows) {
        const existing = db
          .prepare("SELECT id FROM motion_votes WHERE motion_id = ? AND user_id = ?")
          .get(row.motion_id, ctx.user.id);
        if (existing) {
          // Maak er een update van de bestaande stem.
          spec.op = "update";
          spec.filters = [{ op: "eq", col: "id", val: existing.id }];
          spec.data = { vote_type: row.vote_type };
          delete spec.conflict;
          return spec;
        }
      }
    }

    if (table === "motions") enforceMotionLimit(ctx);

    return spec;
  }

  // ---------------------------------------------------------- update/delete
  if (op === "update" || op === "delete") {
    if (ADMIN_ONLY_TABLES.has(table)) {
      if (!ctx.isAdmin) {
        throw new AuthzError("Je hebt hier geen rechten voor.");
      }
      return spec;
    }

    if (table === "profiles") {
      const own = db
        .prepare("SELECT * FROM profiles WHERE id = ?")
        .get(ctx.user.id);

      // Welke rijen worden geraakt? Dat bepalen wij, niet de client.
      const targets = fetchRows("profiles", spec.filters);
      if (!targets.length) {
        throw new AuthzError("Onbekend profiel.", 404);
      }

      for (const target of targets) {
        const isSelf = target.id === ctx.user.id;
        if (!isSelf && !ctx.isAdmin && !ctx.isModerator) {
          throw new AuthzError("Je kunt alleen je eigen profiel wijzigen.");
        }

        if (op === "update" && spec.data) {
          const data = Array.isArray(spec.data) ? spec.data[0] : spec.data;
          const fields = Object.keys(data);

          if (!ctx.isAdmin) {
            for (const field of fields) {
              if (field === "id" || field === "created_at" || field === "updated_at") continue;
              if (ADMIN_ONLY_PROFILE_FIELDS.has(field)) {
                if (field === "user_role" && isSelf) {
                  // Alleen de zelf te kiezen accounttypes mag iemand zelf
                  // zetten: 'burger', 'raadslid' of 'griffier'.
                  if (!SELF_SERVICE_ROLES.includes(data.user_role)) {
                    throw new AuthzError("Je kunt dit accounttype niet zelf kiezen.");
                  }
                  continue;
                }
                throw new AuthzError("Je kunt dit veld niet zelf wijzigen.");
              }
              if (isSelf) {
                if (!SELF_PROFILE_FIELDS.has(field)) {
                  throw new AuthzError("Je kunt dit veld niet zelf wijzigen.");
                }
              } else if (!MODERATOR_PROFILE_FIELDS.has(field)) {
                throw new AuthzError(
                  "Een moderator kan alleen de status en verificatie aanpassen.",
                );
              }
            }
          }

          // De gemeente van je eigen profiel: naar de canonieke naam en
          // maximaal eens per 30 dagen wijzigbaar.
          if (isSelf && data.gemeente !== undefined) {
            const m = normalizeMunicipality(data.gemeente);
            if (!m) {
              throw new AuthzError("Onbekende gemeente.", 400);
            }
            const check = checkGemeenteChangeAllowed(own, m.slug);
            data.gemeente = m.name;
            if (check.changedAt) data.gemeente_changed_at = check.changedAt;
          }
        }
      }

      // Zet de scope vast op het eigen profiel, zodat een update nooit
      // een ander profiel kan raken.
      if (!ctx.isAdmin && !ctx.isModerator) {
        spec.filters = [
          ...(spec.filters || []),
          { op: "eq", col: "id", val: ctx.user.id },
        ];
      }
      return spec;
    }

    if (table === "motion_takeups" && op === "update") {
      throw new AuthzError("Een opgepakte motie kun je alleen loslaten of opnieuw oppakken.");
    }

    if (OWNED_TABLES[table]) {
      const ownerCol = OWNED_TABLES[table];
      const targets = fetchRows(table, spec.filters);
      if (!targets.length) {
        throw new AuthzError("Onbekend item.", 404);
      }

      // Een eigen stem of reactie intrekken mag altijd: dat is opruimen,
      // geen meedoen. Maar een bestaande stem wijzigen is wel een nieuwe
      // participatiehandeling, en die staat achter de bevestiging.
      if (op === "update" && PARTICIPATION_TABLES.has(table)) {
        assertParticipationAllowed(ctx);
      }

      for (const target of targets) {
        const isSelf = target[ownerCol] === ctx.user.id;
        if (!isSelf && !ctx.isAdmin) {
          throw new AuthzError("Je kunt alleen je eigen gegevens wijzigen.");
        }
      }

      // Gemeentegrens.
      if (GEMEENTE_BOUND_TABLES.has(table)) {
        for (const target of targets) {
          if (table === "comment_upvotes" || table === "comment_downvotes") {
            const m = commentMunicipality(target.comment_id);
            assertSameMunicipality(ctx, m, "reacties liken");
            continue;
          }
          const m = motionMunicipality(target.motion_id);
          assertSameMunicipality(ctx, m, "reageren op moties");
        }
      }

      if (!ctx.isAdmin) {
        spec.filters = [
          ...(spec.filters || []),
          { op: "eq", col: ownerCol, val: ctx.user.id },
        ];
      }
      return spec;
    }

    if (table === "motion_attachments") {
      const targets = fetchRows("motion_attachments", spec.filters);
      if (!targets.length) {
        throw new AuthzError("Onbekende bijlage.", 404);
      }
      for (const target of targets) {
        const m = motionMunicipality(target.motion_id);
        assertSameMunicipality(ctx, m, "bijlagen beheren");
      }
      if (!ctx.isAdmin) {
        const ids = targets.map((t) => t.id);
        spec.filters = [
          ...(spec.filters || []),
          { op: "in", col: "id", val: ids },
        ];
      }
      return spec;
    }

    throw new AuthzError("Je hebt hier geen rechten voor.");
  }

  return spec;
}
