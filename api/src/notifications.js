// Notificaties over moties.
//
// Er zijn twee plekken waar een melding ontstaat:
//   1. de app zelf (een reactie, een stem, een like, een statuswijziging);
//   2. de deadline-herinnering (een eigen interval in de server).
//
// De melding zelf staat altijd in de tabel `notifications`, zodat de
// klok in de app hem toont. De MAIL gaat alleen als de gebruiker die
// voorkeur aan heeft staan.
//
// De voorkeuren staan in `profiles.notification_preferences` als JSON in
// een TEXT-kolom. Ontbreekt de kolom of een sleutel, dan geldt de
// standaard: alles aan.

import { db } from "./db.js";
import { brand } from "./branding.js";
import { sendMailSafe, mailConfig } from "./mail.js";
import {
  motionNotificationMail,
  weeklyDigestMail,
  onboardingMail,
} from "./mail_templates.js";
import { normalizeMunicipality } from "./municipalities.js";

/**
 * De kanalen waarop een melding binnen kan komen.
 *
 * Per soort melding kiest de gebruiker zelf: e-mail, browser, of beide.
 * De browserkeuze wordt door de app zelf afgehandeld; de server beslist
 * alleen over de mail.
 */
const KANAAL = { EMAIL: "email", BROWSER: "browser" };

/** Standaardvoorkeuren: e-mail aan, browser uit. */
const STANDAARD = {
  comment_likes: { email: true, browser: false },
  comment_replies: { email: true, browser: false },
  motion_comments: { email: true, browser: false },
  motion_votes: { email: true, browser: false },
  raads_motion_comments: { email: true, browser: false },
  deadline_reminders: { email: true, browser: false },
  motion_status_updates: { email: true, browser: false },
  new_gemeente_motions: { email: true, browser: false },
  community_comments: { email: true, browser: false },
  weekly_digest: { email: true, browser: false },
  onboarding: { email: true, browser: false },
};

/**
 * De voorkeuren van één gebruiker.
 *
 * De kolom is TEXT met JSON erin. Per soort melding staat daar een kanaalobject
 * met `email` en `browser`. Oudere profielen bevatten nog kale booleans;
 * die betekenen "alleen e-mail". Komt er onleesbare tekst in, dan vallen we
 * terug op de standaard in plaats van de gebruiker te blokkeren.
 */
export function voorkeurenVoor(userId) {
  if (!userId) return kopie(STANDAARD);
  const rij = db
    .prepare("SELECT notification_preferences FROM profiles WHERE id = ?")
    .get(userId);
  const ruw = rij && rij.notification_preferences;
  if (!ruw) return kopie(STANDAARD);
  try {
    const parsed = typeof ruw === "string" ? JSON.parse(ruw) : ruw;
    if (!parsed || typeof parsed !== "object") return kopie(STANDAARD);
    const uit = kopie(STANDAARD);
    for (const sleutel of Object.keys(STANDAARD)) {
      const waarde = parsed[sleutel];
      if (typeof waarde === "boolean") {
        uit[sleutel] = { email: waarde, browser: false };
      } else if (waarde && typeof waarde === "object") {
        uit[sleutel] = {
          email:
            typeof waarde.email === "boolean" ? waarde.email : STANDAARD[sleutel].email,
          browser:
            typeof waarde.browser === "boolean"
              ? waarde.browser
              : STANDAARD[sleutel].browser,
        };
      }
    }
    return uit;
  } catch {
    return kopie(STANDAARD);
  }
}

/** Een eigen kopie van de standaard, zodat een aanpassing niet doorsijpelt. */
function kopie(bron) {
  const uit = {};
  for (const sleutel of Object.keys(bron)) {
    uit[sleutel] = { ...bron[sleutel] };
  }
  return uit;
}

/**
 * Het e-mailadres en de naam van een gebruiker.
 *
 * Het adres staat in de accounttabel, niet in het profiel: het profiel
 * is databank, het account is de login.
 */
function contactVan(userId) {
  if (!userId) return null;
  const account = db
    .prepare("SELECT email FROM auth_accounts WHERE id = ?")
    .get(userId);
  const profiel = db
    .prepare("SELECT username, full_name, display_name FROM profiles WHERE id = ?")
    .get(userId);
  if (!account || !account.email) return null;
  return {
    email: account.email,
    naam:
      (profiel && (profiel.display_name || profiel.full_name || profiel.username)) ||
      "",
  };
}

/**
 * De rollen die een "raadsmotie" indienen. Voor hen geldt de voorkeur
 * `raads_motion_comments`, voor een burger `motion_comments`.
 */
const RAADSROLLEN = ["raadslid", "griffier", "moderator", "admin"];

/**
 * De eigenaar van een motie.
 *
 * Een motie bestaat in twee vormen: de platformrij (id `nb-<notubiz_id>`)
 * en de archiefrij (notubiz_id). Reacties kunnen op beide wijzen naar de
 * motie verwijzen, dus we zoeken in beide.
 */
function eigenaarVanMotie(motionId) {
  if (!motionId) return null;
  const rij = db
    .prepare(
      "SELECT id, user_id, title, slug FROM motions WHERE id = ? OR id = ?",
    )
    .get(String(motionId), "nb-" + String(motionId));
  if (!rij || !rij.user_id) return null;
  return rij;
}

/**
 * Welke voorkeur telt voor de eigenaar van deze motie.
 *
 * De voorkeur hangt af van de rol van de eigenaar: iemand die als
 * raadslid een motie indient, wil 'raads_motion_comments'; een burger
 * wil 'motion_comments'. De voorkeuren staan los van elkaar, dus het is
 * een keuze per gebruiker.
 */
function voorkeurVoorMotie(eigenaar) {
  if (!eigenaar) return null;
  const profiel = db
    .prepare("SELECT user_role FROM profiles WHERE id = ?")
    .get(eigenaar.user_id);
  const rol = profiel ? String(profiel.user_role || "").toLowerCase() : "";
  return RAADSROLLEN.includes(rol) ? "raads_motion_comments" : "motion_comments";
}

/** De link naar de motie, zoals de frontend hem gebruikt. */
function motieUrl(rij) {
  if (!rij) return null;
  const basis = mailConfig().publicUrl;
  const slug = rij.slug && String(rij.slug).trim();
  return `${basis}/motie/${slug || rij.id}`;
}

/**
 * Maak een melding aan en verstuur eventueel een mail.
 *
 * `voorkeur` is de sleutel in de voorkeuren van de ontvanger. Staat die
 * uit, dan komt er geen mail, maar de melding komt wel in de app te
 * staan: de klok in de app toont activiteit, de voorkeur gaat over de
 * mail.
 */
export async function melding({
  userId,
  type,
  title,
  message,
  relatedMotionId = null,
  relatedCommentId = null,
  relatedUserId = null,
  metadata = null,
  voorkeur = null,
  motionRij = null,
  url = null,
  mailBuilder = null,
  actionLabel = null,
}) {
  if (!userId) return null;

  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  // De voorkeurssleutel gaat mee in de metadata. De app weet zo welke
  // schuifjes bij deze melding horen; het type van de melding alleen is
  // niet genoeg, want een reactie op een raadsmotie hoort bij een
  // ander voorkeurstype dan een reactie op een burgermotie.
  const metadataMetVoorkeur = voorkeur
    ? { ...(metadata || {}), voorkeur }
    : metadata;

  db.prepare(
    "INSERT INTO notifications (" +
      "id, user_id, type, title, message, read_status," +
      " related_motion_id, related_comment_id, related_user_id," +
      " metadata, created_at, updated_at" +
      ") VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    userId,
    type,
    title,
    message,
    relatedMotionId,
    relatedCommentId,
    relatedUserId,
    metadataMetVoorkeur ? JSON.stringify(metadataMetVoorkeur) : null,
    now,
    now,
  );

  // De mail gaat alleen als het kanaal e-mail aanstaat.
  if (voorkeur) {
    const voorkeuren = voorkeurenVoor(userId);
    const kanaal = voorkeuren[voorkeur];
    if (!kanaal || kanaal[KANAAL.EMAIL] !== true) return { id, mail: false };
  }

  const contact = contactVan(userId);
  if (!contact) return { id, mail: false };

  // Een bundeling wijst naar de gemeentepagina, een losse melding naar de motie.
  const doelUrl = url || (motionRij ? motieUrl(motionRij) : null);
  const mail = mailBuilder
    ? mailBuilder({ contact, title, message, url: doelUrl })
    : motionNotificationMail({
        email: contact.email,
        username: contact.naam,
        title,
        message,
        motionUrl: doelUrl,
        actionLabel: actionLabel || "Bekijk de motie",
      });
  await sendMailSafe(mail);

  return { id, mail: true };
}

/**
 * Wat er na een schrijfactie in de app gebeurt.
 *
 * De app schrijft zelf reacties, stemmen en likes via de querylaag. De
 * server leest hier de uitkomst van en maakt de meldingen. Zo hoeft de
 * frontend geen notificatielogica te dragen.
 */
export async function naSchrijfactie(table, spec, resultaat, ctx = {}) {
  const op = (spec && spec.op) || "select";
  if (!["insert", "upsert", "update"].includes(op)) return;

  const gebruikerId = ctx.userId || null;
  const rijen = (resultaat && resultaat.data) || [];
  if (!rijen.length && !(table === "motions" && op === "update")) return;

  if (table === "motion_comments" && op !== "update") {
    for (const rij of rijen) await meldingBijReactie(rij, gebruikerId);
    return;
  }

  if (table === "motion_votes" && op !== "update") {
    for (const rij of rijen) await meldingBijStem(rij, gebruikerId);
    return;
  }

  if (table === "comment_upvotes" && op !== "update") {
    for (const rij of rijen) await meldingBijLike(rij, gebruikerId);
    return;
  }

  if (table === "motions" && op === "update") {
    await meldingBijStatuswijziging(spec, ctx);
  }
}

/** Iemand reageert op een motie. */
async function meldingBijReactie(rij, gebruikerId) {
  const eigenaar = eigenaarVanMotie(rij.motion_id);
  if (!eigenaar) return;
  // Op je eigen reactie reageren melden we niet.
  if (eigenaar.user_id === gebruikerId) return;

  const ouder = ouderReactie(rij);
  const ouderIsEigenaar = !!(ouder && ouder.user_id === eigenaar.user_id);

  const naam = contactVan(gebruikerId);
  const wie = naam ? (naam.naam || "iemand") : "iemand";

  // De eigenaar van de motie krijgt de melding, behalve wanneer de
  // reactie een antwoord op zijn eigen reactie is: dan krijgt hij de
  // melding over de reply. Zo komt er per actie één mail.
  if (!ouderIsEigenaar) {
    await melding({
      userId: eigenaar.user_id,
      type: "motion_comment",
      title: `${wie} reageerde op je motie`,
      message: `Er is een nieuwe reactie op "${eigenaar.title}".`,
      relatedMotionId: eigenaar.id,
      relatedCommentId: rij.id || null,
      relatedUserId: gebruikerId,
      voorkeur: voorkeurVoorMotie(eigenaar),
      motionRij: eigenaar,
    });
  }

  // Een reactie op een reactie: de schrijver van de reactie waarop je
  // antwoordt, krijgt daar een eigen melding over. Anders hoort
  // niemand dat er op zijn reactie is geantwoord.
  await meldingBijReactieOpReactie(rij, gebruikerId, eigenaar, ouder);
}

/** De reactie waarop wordt geantwoord, of null. */
function ouderReactie(rij) {
  if (!rij.parent_comment_id) return null;
  return (
    db
      .prepare("SELECT id, user_id, motion_id FROM motion_comments WHERE id = ?")
      .get(rij.parent_comment_id) || null
  );
}

/**
 * Iemand antwoordt op een reactie.
 *
 * De melding gaat naar de schrijver van de reactie waarop geantwoord
 * wordt, niet naar de eigenaar van de motie: die kreeg de melding van
 * de oorspronkelijke reactie al.
 */
async function meldingBijReactieOpReactie(rij, gebruikerId, eigenaar, ouder) {
  if (!ouder || !ouder.user_id) return;
  // Op je eigen reactie antwoorden melden we niet.
  if (ouder.user_id === gebruikerId) return;

  const naam = contactVan(gebruikerId);
  const wie = naam ? (naam.naam || "iemand") : "iemand";

  await melding({
    userId: ouder.user_id,
    type: "comment_reply",
    title: `${wie} reageerde op je reactie`,
    message: eigenaar
      ? `Er is een reactie op jouw reactie bij "${eigenaar.title}".`
      : "Er is een reactie op jouw reactie.",
    relatedMotionId: eigenaar ? eigenaar.id : null,
    relatedCommentId: rij.id || null,
    relatedUserId: gebruikerId,
    voorkeur: "comment_replies",
    motionRij: eigenaar,
  });
}

/**
 * Iemand reageert in de community op een idee of op een reactie daarop.
 *
 * De eigenaar van het idee krijgt bericht bij een nieuwe reactie. Reageert
 * iemand op een bestaande reactie, dan gaat de melding naar de schrijver
 * van die reactie. Is de schrijver ook de eigenaar van het idee, dan komt
 * er één melding, niet twee.
 */
export async function meldingBijDaoReactie(commentId) {
  const rij = db
    .prepare(
      "SELECT c.id, c.idee_id, c.parent_comment_id, c.user_id, c.role, c.body," +
        " c.created_at, i.titel, i.user_id AS idee_user" +
        " FROM dao_comments c JOIN dao_ideeen i ON i.id = c.idee_id WHERE c.id = ?",
    )
    .get(commentId);
  if (!rij) return;

  const auteur = rij.user_id ? contactVan(rij.user_id) : null;
  const wie =
    (auteur && auteur.naam) ||
    (rij.role === "agent"
      ? `de ${brand.name}-agent`
      : rij.role === "beheerder"
        ? "een beheerder"
        : "iemand");

  const ouder = rij.parent_comment_id
    ? db
        .prepare("SELECT id, user_id FROM dao_comments WHERE id = ?")
        .get(rij.parent_comment_id)
    : null;

  const link = `${mailConfig().publicUrl}/community/idee/${rij.idee_id}`;

  if (
    rij.idee_user &&
    rij.idee_user !== rij.user_id &&
    !(ouder && ouder.user_id === rij.idee_user)
  ) {
    await melding({
      userId: rij.idee_user,
      type: "community_comment",
      title: `${wie} reageerde op je communityvraag`,
      message: `Er is een nieuwe reactie op "${rij.titel}".`,
      relatedCommentId: rij.id,
      relatedUserId: rij.user_id,
      voorkeur: "community_comments",
      url: link,
      actionLabel: "Bekijk de communityvraag",
    });
  }

  if (ouder && ouder.user_id && ouder.user_id !== rij.user_id) {
    await melding({
      userId: ouder.user_id,
      type: "comment_reply",
      title: `${wie} reageerde op je reactie`,
      message: `Er is een reactie op jouw reactie bij "${rij.titel}".`,
      relatedCommentId: rij.id,
      relatedUserId: rij.user_id,
      voorkeur: "comment_replies",
      url: link,
      actionLabel: "Bekijk de reactie",
    });
  }
}

/** Iemand stemt op een motie. */
async function meldingBijStem(rij, gebruikerId) {
  const eigenaar = eigenaarVanMotie(rij.motion_id);
  if (!eigenaar) return;
  if (eigenaar.user_id === gebruikerId) return;

  const naam = contactVan(gebruikerId);
  const wie = naam ? (naam.naam || "iemand") : "iemand";
  const richting = String(rij.vote_type || "").toLowerCase();
  const stem = richting === "tegen" ? "tegen" : "voor";

  await melding({
    userId: eigenaar.user_id,
    type: "motion_vote",
    title: `${wie} stemde ${stem} op je motie`,
    message: `Er is op "${eigenaar.title}" gestemd.`,
    relatedMotionId: eigenaar.id,
    relatedUserId: gebruikerId,
    voorkeur: "motion_votes",
    motionRij: eigenaar,
  });
}

/** Iemand liket een reactie. */
async function meldingBijLike(rij, gebruikerId) {
  if (!rij.comment_id) return;
  const reactie = db
    .prepare("SELECT id, user_id, motion_id FROM motion_comments WHERE id = ?")
    .get(rij.comment_id);
  if (!reactie || !reactie.user_id) return;
  if (reactie.user_id === gebruikerId) return;

  const eigenaar = eigenaarVanMotie(reactie.motion_id);
  const naam = contactVan(gebruikerId);
  const wie = naam ? (naam.naam || "iemand") : "iemand";

  await melding({
    userId: reactie.user_id,
    type: "comment_like",
    title: `${wie} likte je reactie`,
    message: eigenaar
      ? `Je reactie op "${eigenaar.title}" heeft een like gekregen.`
      : "Je reactie heeft een like gekregen.",
    relatedMotionId: eigenaar ? eigenaar.id : null,
    relatedCommentId: reactie.id,
    relatedUserId: gebruikerId,
    voorkeur: "comment_likes",
    motionRij: eigenaar,
  });
}

/**
 * De status van een motie verandert.
 *
 * De beheerder zet de status (alleen die mag moties bijwerken). De
 * eigenaar van de motie wil daarvan op de hoogte zijn.
 */
async function meldingBijStatuswijziging(spec, ctx) {
  const voor = ctx.motieVoorUpdate;
  if (!voor || !voor.length) return;

  const nieuweStatus = spec && spec.data ? spec.data.status : undefined;
  if (nieuweStatus === undefined) return;

  for (const rij of voor) {
    if (!rij.user_id) continue;
    if (String(rij.status || "") === String(nieuweStatus)) continue;

    await melding({
      userId: rij.user_id,
      type: "motion_status",
      title: `De status van je motie is gewijzigd`,
      message: `"${rij.title}" gaat van ${rij.status} naar ${nieuweStatus}.`,
      relatedMotionId: rij.id,
      voorkeur: "motion_status_updates",
      motionRij: rij,
    });
  }
}

/**
 * De kalenderdatum van vandaag, in de tijdzone van de server.
 *
 * De deadline staat als kale datum (YYYY-MM-DD) in de database, dus de
 * vergelijking moet op kalenderdata gebeuren. Met `toISOString()` zou je
 * de UTC-datum nemen, en dat verschuift de dag rond middernacht.
 */
function lokaleDatum(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dag = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dag}`;
}

/**
 * Het aantal hele dagen tot de deadline.
 *
 * Telt in kalenderdagen, niet in etmalen: een deadline die morgen sluit, is
 * één dag, ook als het nu al bij middernacht is. Met een etmaalberekening
 * telde een deadline van morgenochtend als nul dagen, en mailde de
 * herinnering "vandaag is de deadline".
 */
function dagenTotDeadline(deadlineDate) {
  const vandaag = new Date();
  const vandaagUtc = Date.UTC(
    vandaag.getFullYear(),
    vandaag.getMonth(),
    vandaag.getDate(),
  );
  const delen = String(deadlineDate || "").split("-").map(Number);
  const [j, m, d] = delen;
  if (!j || !m || !d) return 0;
  const deadlineUtc = Date.UTC(j, m - 1, d);
  return Math.max(0, Math.round((deadlineUtc - vandaagUtc) / (24 * 3600 * 1000)));
}

/**
 * De deadline-herinnering.
 *
 * Er is geen externe scheduler: de server belt zichzelf eenmaal per
 * dag. Herinneringen zijn eenmalig per motie per dag, zodat een
 * herstart of een tweede ronde geen dubbele mail oplevert.
 */
export async function herinnerDeadline() {
  const vandaag = new Date();
  const horizon = new Date(vandaag.getTime() + 2 * 24 * 3600 * 1000);
  const isoVandaag = lokaleDatum(vandaag);
  const isoHorizon = lokaleDatum(horizon);

  const moties = db
    .prepare(
      "SELECT id, user_id, title, slug, deadline_date, status FROM motions " +
        "WHERE user_id IS NOT NULL AND user_id != '' " +
        "AND deadline_date IS NOT NULL AND deadline_date != '' " +
        "AND deadline_date >= ? AND deadline_date <= ?",
    )
    .all(isoVandaag, isoHorizon);

  for (const motie of moties) {
    const al = db
      .prepare(
        "SELECT id FROM notifications WHERE user_id = ? AND type = 'deadline_reminder' " +
          "AND related_motion_id = ? AND substr(created_at, 1, 10) = ?",
      )
      .get(motie.user_id, motie.id, isoVandaag);
    if (al) continue;

    const dagen = dagenTotDeadline(motie.deadline_date);

    await melding({
      userId: motie.user_id,
      type: "deadline_reminder",
      title:
        dagen === 0
          ? "Vandaag is de deadline van je motie"
          : `Nog ${dagen} ${dagen === 1 ? "dag" : "dagen"} tot de deadline`,
      message: `"${motie.title}" sluit ${motie.deadline_date}.`,
      relatedMotionId: motie.id,
      voorkeur: "deadline_reminders",
      motionRij: motie,
    });
  }
}

/** Het meldingstype en de voorkeur voor nieuwe moties in de eigen gemeente. */
const GEMEENTE_NIEUWS = "new_gemeente_motions";

/** Hoeveel titels we in één melding noemen; de rest vatten we samen. */
const MAX_IN_BERICHT = 10;

/** Meer nieuwe rijen dan dit in één ronde wijst op een herbouw van de database. */
const MAX_PER_BUNDEL = 50;

/** Archieftitels zijn soms een halve zin; zo houden we de mail leesbaar. */
const MAX_TITEL = 90;

/**
 * Nieuwe moties in de eigen gemeente, gebundeld per gebruiker.
 *
 * De crawl haalt drie keer per dag nieuwe raadsstukken op. Een melding per
 * motie zou dus drie keer per dag mail zijn, daarom bundelen we tot één
 * melding per ronde per gebruiker.
 *
 * Wat "nieuw" is halen we uit de rowid van de archiefrij. De crawler schrijft
 * met INSERT ... ON CONFLICT DO UPDATE, dus een bestaande motie houdt haar
 * rowid en alleen een echt nieuwe motie krijgt een hogere. De marker staat in
 * de metadata van de vorige melding, zodat er geen kolom of tabel bij hoeft:
 *
 *   archiefRowid  de hoogste rowid die al gemeld is
 *   platformTot   het tijdstip waarop de vorige ronde liep
 *
 * De eerste ronde meldt niets en zet alleen de marker. Zo krijgt niemand bij
 * het aanzetten een berg oude moties in zijn mailbox. Komt er in één ronde
 * meer binnen dan MAX_PER_BUNDEL, dan is de database waarschijnlijk opnieuw
 * opgebouwd; we schuiven de marker dan door zonder melding.
 *
 * Alleen geverifieerde, actieve profielen met een gemeente doen mee: het
 * adres van een ongeverifieerd account is niet gecontroleerd.
 *
 * Met dryRun gebeurt er niets; dan krijg je alleen terug wie wat zou krijgen.
 */
export async function gemeenteNieuws({ dryRun = false } = {}) {
  const profielen = db
    .prepare(
      "SELECT id, gemeente FROM profiles " +
        "WHERE gemeente IS NOT NULL AND trim(gemeente) != '' " +
        "AND verification_status = 'verified' AND account_status = 'active'",
    )
    .all();

  const nu = new Date();
  const isoNu = nu.toISOString();
  const isoGisteren = new Date(nu.getTime() - 24 * 3600 * 1000).toISOString();

  const maxRowid =
    db.prepare("SELECT MAX(rowid) AS m FROM gemeente_moties").get().m || 0;

  /** Zet de marker zonder melding: de eerste ronde en na een herbouw. */
  const zetMarker = (userId, titel, bericht, marker) => {
    db.prepare(
      "INSERT INTO notifications (" +
        "id, user_id, type, title, message, read_status, metadata, created_at, updated_at" +
        ") VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)",
    ).run(
      crypto.randomUUID(),
      userId,
      GEMEENTE_NIEUWS,
      titel,
      bericht,
      JSON.stringify(marker),
      isoNu,
      isoNu,
    );
  };

  const uitkomst = [];

  for (const profiel of profielen) {
    const m = normalizeMunicipality(profiel.gemeente);
    if (!m || !m.slug) continue;

    const laatste = db
      .prepare(
        "SELECT metadata FROM notifications WHERE user_id = ? AND type = ? " +
          "ORDER BY created_at DESC LIMIT 1",
      )
      .get(profiel.id, GEMEENTE_NIEUWS);

    // Eerste ronde: alleen de marker, geen melding.
    if (!laatste) {
      const rij = {
        userId: profiel.id,
        gemeente: m.name,
        slug: m.slug,
        eersteRonde: true,
        archief: 0,
        platform: 0,
        titels: [],
        message: `Vanaf nu krijg je nieuwe moties in ${m.name}.`,
      };
      if (dryRun) {
        uitkomst.push({ ...rij, mail: false, droog: true });
        continue;
      }
      zetMarker(
        profiel.id,
        "Meldingen over je gemeente staan aan",
        rij.message,
        { archiefRowid: maxRowid, platformTot: isoNu },
      );
      uitkomst.push({ ...rij, mail: false });
      continue;
    }

    let marker = {};
    try {
      marker = laatste.metadata ? JSON.parse(laatste.metadata) : {};
    } catch {
      marker = {};
    }

    const archiefVanaf = Number.isInteger(marker.archiefRowid)
      ? marker.archiefRowid
      : maxRowid;
    const platformVanaf =
      typeof marker.platformTot === "string" && marker.platformTot
        ? marker.platformTot
        : isoGisteren;

    const aantalNieuw = db
      .prepare(
        "SELECT COUNT(*) AS n FROM gemeente_moties " +
          "WHERE LOWER(gemeente_slug) = ? AND rowid > ?",
      )
      .get(m.slug, archiefVanaf).n;

    // Veel meer dan een dag kan: de database is opnieuw opgebouwd.
    if (aantalNieuw > MAX_PER_BUNDEL) {
      const rij = {
        userId: profiel.id,
        gemeente: m.name,
        slug: m.slug,
        overgeslagen: aantalNieuw,
        archief: 0,
        platform: 0,
        titels: [],
        message: `${aantalNieuw} nieuwe rijen in ${m.name}; marker doorgeschoven zonder melding.`,
      };
      if (dryRun) {
        uitkomst.push({ ...rij, mail: false, droog: true });
        continue;
      }
      zetMarker(
        profiel.id,
        "Meldingen over je gemeente",
        `We houden je op de hoogte van nieuwe moties in ${m.name}.`,
        { archiefRowid: maxRowid, platformTot: isoNu },
      );
      uitkomst.push({ ...rij, mail: false });
      continue;
    }

    const archief = db
      .prepare(
        "SELECT rowid AS rid, title FROM gemeente_moties " +
          "WHERE LOWER(gemeente_slug) = ? AND rowid > ? ORDER BY rowid DESC",
      )
      .all(m.slug, archiefVanaf);

    // De platformmoties dragen de gemeentenaam. Het volume per dag is klein,
    // dus we filteren hier in JS op de genormaliseerde slug.
    const kandidaten = db
      .prepare(
        "SELECT title, type, created_at, gemeente FROM motions " +
          "WHERE created_at > ? AND (is_draft IS NULL OR is_draft = 0) " +
          "AND (user_id IS NULL OR user_id != ?) " +
          "AND type IN ('burgermotie', 'raadsmotie', 'burgerinitiatief') " +
          "ORDER BY created_at DESC LIMIT 500",
      )
      .all(platformVanaf, profiel.id);

    const platform = kandidaten.filter((rij) => {
      const gm = normalizeMunicipality(rij.gemeente);
      return gm && gm.slug === m.slug;
    });

    const totaal = archief.length + platform.length;
    if (!totaal) continue;

    const titels = [
      ...platform.map((rij) => rij.title),
      ...archief.map((rij) => rij.title),
    ]
      .map((t) => (t == null ? "" : String(t).trim()))
      .filter(Boolean)
      .map((t) =>
        t.length > MAX_TITEL ? t.slice(0, MAX_TITEL - 1).trimEnd() + "…" : t,
      );

    const genoemd = titels.slice(0, MAX_IN_BERICHT);
    const rest = titels.length - genoemd.length;

    const message =
      `Er ${totaal === 1 ? "is" : "zijn"} ${totaal} nieuwe ` +
      `${totaal === 1 ? "motie" : "moties"} in ${m.name}: ` +
      genoemd.map((t) => `"${t}"`).join(", ") +
      (rest > 0 ? ` en nog ${rest} meer.` : ".");

    // De marker schuift door naar de hoogste rowid die nu meedoet.
    const archiefRowid = archief.reduce(
      (hoogste, rij) => (rij.rid > hoogste ? rij.rid : hoogste),
      archiefVanaf,
    );

    const rij = {
      userId: profiel.id,
      gemeente: m.name,
      slug: m.slug,
      archief: archief.length,
      platform: platform.length,
      titels: genoemd,
      message,
    };

    if (dryRun) {
      uitkomst.push({ ...rij, mail: false, droog: true });
      continue;
    }

    const resultaat = await melding({
      userId: profiel.id,
      type: GEMEENTE_NIEUWS,
      title:
        totaal === 1
          ? `Nieuwe motie in ${m.name}`
          : `${totaal} nieuwe moties in ${m.name}`,
      message,
      voorkeur: GEMEENTE_NIEUWS,
      metadata: { archiefRowid, platformTot: isoNu },
      url: `${mailConfig().publicUrl}/${m.slug}/moties`,
    });

    uitkomst.push({ ...rij, mail: !!(resultaat && resultaat.mail) });
  }

  return uitkomst;
}

/** Een datum als "17 december 2026". */
function datumNl(waarde) {
  const delen = String(waarde || "").split("-").map(Number);
  if (!delen[0] || !delen[1] || !delen[2]) return "";
  const datum = new Date(Date.UTC(delen[0], delen[1] - 1, delen[2]));
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(datum);
}

/** Heeft deze gebruiker al op een motie gestemd? */
function heeftGeStemd(userId, ids) {
  for (const id of ids) {
    const rij = db
      .prepare(
        "SELECT 1 FROM motion_votes WHERE user_id = ? AND motion_id = ? LIMIT 1",
      )
      .get(userId, id);
    if (rij) return true;
  }
  return false;
}

/**
 * De twee-wekelijkse selectie voor de eigen gemeente.
 *
 * Per actief, bevestigd profiel met een gemeente: hooguit drie moties.
 * Eerst de moties die binnen veertien dagen sluiten, daarna de meest
 * recente moties uit de gemeente. Elke motie krijgt de status, de
 * raadsstemming en of de ontvanger al gestemd heeft mee.
 *
 * De mail gaat alleen als de voorkeur `weekly_digest` aanstaat en er
 * vandaag nog niet zo'n melding voor deze gebruiker is gemaakt.
 */
export async function wekelijkseDigest({ dryRun = false } = {}) {
  const profielen = db
    .prepare(
      "SELECT p.id, p.gemeente FROM profiles p " +
        "JOIN auth_accounts a ON a.id = p.id " +
        "WHERE trim(coalesce(p.gemeente, '')) != '' " +
        "AND coalesce(p.account_status, 'active') = 'active' " +
        "AND (a.is_confirmed = 1 OR a.email_verified_at IS NOT NULL)",
    )
    .all();

  const nu = new Date();
  const vandaag = lokaleDatum(nu);
  const overTweeWeken = lokaleDatum(
    new Date(nu.getTime() + 14 * 24 * 3600 * 1000),
  );
  const beginVandaag = new Date(nu);
  beginVandaag.setHours(0, 0, 0, 0);

  const uitkomst = [];

  for (const profiel of profielen) {
    const m = normalizeMunicipality(profiel.gemeente);
    if (!m || !m.slug) continue;

    const voorkeuren = voorkeurenVoor(profiel.id);
    if (!voorkeuren.weekly_digest || voorkeuren.weekly_digest.email !== true) {
      continue;
    }

    const al = db
      .prepare(
        "SELECT 1 FROM notifications WHERE user_id = ? AND type = 'weekly_digest' " +
          "AND created_at >= ? LIMIT 1",
      )
      .get(profiel.id, beginVandaag.toISOString());
    if (al) continue;

    const sluitend = db
      .prepare(
        "SELECT id, title, slug, gemeente, deadline_date, status FROM motions " +
          "WHERE (is_draft IS NULL OR is_draft = 0) " +
          "AND deadline_date IS NOT NULL AND deadline_date != '' " +
          "AND deadline_date >= ? AND deadline_date <= ? " +
          "ORDER BY deadline_date ASC LIMIT 100",
      )
      .all(vandaag, overTweeWeken)
      .filter((rij) => {
        const gm = normalizeMunicipality(rij.gemeente);
        return gm && gm.slug === m.slug;
      })
      .slice(0, 2)
      .map((rij) => {
        const gestemd = heeftGeStemd(profiel.id, [rij.id]);
        return {
          label: "Sluit bijna",
          title: rij.title || "Motie",
          url: `${mailConfig().publicUrl}/motie/${rij.slug || rij.id}`,
          meta: [
            `Sluit ${datumNl(rij.deadline_date)}`,
            rij.status ? `Status: ${rij.status}` : null,
            gestemd ? "Jij hebt al gestemd" : "Jij hebt nog niet gestemd",
          ]
            .filter(Boolean)
            .join(" · "),
        };
      });

    const recent = db
      .prepare(
        "SELECT notubiz_id, title, motion_datum, status, aantal_stemmen," +
          " stem_voor, stem_tegen FROM gemeente_moties_zichtbaar " +
          "WHERE LOWER(gemeente_slug) = ? AND motion_datum IS NOT NULL " +
          "AND trim(motion_datum) != '' AND motion_datum <= date('now') " +
          "ORDER BY motion_datum DESC, notubiz_id DESC LIMIT 6",
      )
      .all(m.slug)
      .map((rij) => {
        const gestemd = heeftGeStemd(profiel.id, [
          rij.notubiz_id,
          "nb-" + rij.notubiz_id,
        ]);
        const stemmen = Number(rij.aantal_stemmen || 0);
        const raadsstemming =
          stemmen > 0
            ? `Raadsstemming: ${Number(rij.stem_voor || 0)} voor, ${Number(rij.stem_tegen || 0)} tegen`
            : "Nog geen stemming";
        return {
          label: "Nieuw",
          title: rij.title || "Motie",
          url: `${mailConfig().publicUrl}/${m.slug}/moties/${rij.notubiz_id}`,
          meta: [
            datumNl(rij.motion_datum),
            rij.status ? `Status: ${rij.status}` : null,
            raadsstemming,
            gestemd ? "Jij hebt al gestemd" : "Jij hebt nog niet gestemd",
          ]
            .filter(Boolean)
            .join(" · "),
        };
      });

    const items = [...sluitend, ...recent].slice(0, 3);
    if (!items.length) continue;

    const rij = {
      userId: profiel.id,
      gemeente: m.name,
      slug: m.slug,
      items: items.map((i) => ({ label: i.label, title: i.title })),
    };

    if (dryRun) {
      uitkomst.push({ ...rij, mail: false, droog: true });
      continue;
    }

    const doel = `${mailConfig().publicUrl}/${m.slug}/moties`;
    const resultaat = await melding({
      userId: profiel.id,
      type: "weekly_digest",
      title: `Wat er speelt in ${m.name}`,
      message: `${items.length} ${
        items.length === 1 ? "motie" : "moties"
      } in ${m.name} om te bekijken.`,
      voorkeur: "weekly_digest",
      metadata: { aantal: items.length },
      url: doel,
      mailBuilder: ({ contact }) =>
        weeklyDigestMail({
          email: contact.email,
          username: contact.naam,
          gemeente: m.name,
          items,
          url: doel,
        }),
    });

    uitkomst.push({ ...rij, mail: !!(resultaat && resultaat.mail) });
  }

  return uitkomst;
}

/**
 * De onboardingmail voor accounten die drie tot veertien dagen oud zijn.
 *
 * Alleen voor bevestigde, actieve accounts. De mail gaat eenmalig: een
 * verborgen melding van het type `onboarding` onthoudt dat hij verstuurd
 * is. Na een mislukte verzending wordt er niets vastgelegd, zodat de
 * volgende ronde het opnieuw probeert.
 */
export async function onboardingMails({ dryRun = false } = {}) {
  const nu = Date.now();
  const grensOud = new Date(nu - 3 * 24 * 3600 * 1000).toISOString();
  const grensNieuw = new Date(nu - 14 * 24 * 3600 * 1000).toISOString();

  const profielen = db
    .prepare(
      "SELECT p.id, p.gemeente, a.created_at FROM profiles p " +
        "JOIN auth_accounts a ON a.id = p.id " +
        "WHERE coalesce(p.account_status, 'active') = 'active' " +
        "AND (a.is_confirmed = 1 OR a.email_verified_at IS NOT NULL) " +
        "AND a.created_at <= ? AND a.created_at >= ?",
    )
    .all(grensOud, grensNieuw);

  const uitkomst = [];

  for (const profiel of profielen) {
    const voorkeuren = voorkeurenVoor(profiel.id);
    if (!voorkeuren.onboarding || voorkeuren.onboarding.email !== true) continue;

    const al = db
      .prepare(
        "SELECT 1 FROM notifications WHERE user_id = ? AND type = 'onboarding' LIMIT 1",
      )
      .get(profiel.id);
    if (al) continue;

    const contact = contactVan(profiel.id);
    if (!contact || !contact.email) continue;

    const m = normalizeMunicipality(profiel.gemeente);
    const doel = m && m.slug
      ? `${mailConfig().publicUrl}/${m.slug}/moties`
      : `${mailConfig().publicUrl}/moties`;

    const rij = {
      userId: profiel.id,
      gemeente: m ? m.name : profiel.gemeente || "",
      mail: false,
    };
    if (dryRun) {
      uitkomst.push({ ...rij, droog: true });
      continue;
    }

    const verzonden = await sendMailSafe(
      onboardingMail({
        email: contact.email,
        username: contact.naam,
        gemeente: m ? m.name : profiel.gemeente || "",
        url: doel,
      }),
    );
    if (!verzonden || verzonden.ok !== true) {
      uitkomst.push(rij);
      continue;
    }

    const tijd = new Date().toISOString();
    db.prepare(
      "INSERT INTO notifications (" +
        "id, user_id, type, title, message, read_status, metadata, created_at, updated_at" +
        ") VALUES (?, ?, 'onboarding', ?, ?, 1, ?, ?, ?)",
    ).run(
      crypto.randomUUID(),
      profiel.id,
      `Zo doe je mee op ${brand.name}`,
      "Drie manieren om mee te doen in je gemeente.",
      JSON.stringify({ voorkeur: "onboarding" }),
      tijd,
      tijd,
    );

    uitkomst.push({ ...rij, mail: true });
  }

  return uitkomst;
}
