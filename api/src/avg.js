// AVG-opruiming van het platform.
//
// Twee regels:
//  1. Een account dat twaalf maanden niets meer heeft gedaan, wordt opgeschond.
//     De reacties blijven staan (tot hun eigen termijn), maar zonder account:
//     user_id gaat naar NULL en de weergave zegt "Account verwijderd".
//  2. Reacties verdwijnen na 24 maanden, ongeacht bij welk account ze horen.
//
// Dertig dagen voor de opschoning gaat er één waarschuwingsmail uit, zodat
// iemand de kans heeft om in te loggen en het account te behouden. Inloggen
// zet `last_active_at` bij en stopt de klok.
//
// Deze module draait ook de handmatige paden: gegevensexport en het
// verwijderen van het eigen account.

import { existsSync, unlinkSync } from "node:fs";
import { join, basename } from "node:path";
import { db } from "./db.js";
import { sendMailSafe } from "./mail.js";
import { UPLOADS_DIR } from "./db.js";
import { brand } from "./branding.js";

export const INACTIEF_DAGEN = 365;
export const WAARSCHUWING_DAGEN = 335;
export const REACTIE_MAANDEN = 24;

const DAG_MS = 24 * 60 * 60 * 1000;

const isoOp = (tijdstip) => new Date(tijdstip).toISOString();

/** Profiel-ids die met rust gelaten worden: beheerders en moderators. */
const BESCHERMDE_ROLLEN = ["admin", "moderator"];

function isBeschermd(profiel) {
  if (!profiel) return true;
  if (Number(profiel.is_admin) === 1) return true;
  return BESCHERMDE_ROLLEN.includes(String(profiel.user_role || "").toLowerCase());
}

/**
 * Werk `profiles.last_active_at` bij. De authenticatielaag roept dit aan bij
 * elk ingelogd verzoek; de dure schrijfactie doen we hoogstens één keer per
 * etmaal per account.
 */
const vandaagGezien = new Set();
export function markActive(userId) {
  if (!userId) return;
  const dag = new Date().toISOString().slice(0, 10);
  const sleutel = `${userId}|${dag}`;
  if (vandaagGezien.has(sleutel)) return;
  vandaagGezien.add(sleutel);
  try {
    db.prepare("UPDATE profiles SET last_active_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      userId,
    );
  } catch {
    // Een ontbrekende kolom of een ontbrekend profiel mag een verzoek nooit
    // laten falen; de volgende keer loopt het weer mee.
  }
}

/** Verwijder een bestand onder uploads, alleen als de naam geen paden bevat. */
function verwijderUpload(url, map) {
  if (!url) return;
  const naam = basename(String(url));
  if (!naam || naam !== String(url).split("?")[0].split("/").pop()) return;
  const pad = join(UPLOADS_DIR, map, naam);
  try {
    if (existsSync(pad)) unlinkSync(pad);
  } catch (err) {
    console.error("[avg] bestand verwijderen mislukt:", pad, err?.message || err);
  }
}

/**
 * Toestand-inventaris van één account, voor de export.
 * Bevat alleen wat het account zelf heeft gedaan; geen wachtwoordhash en
 * geen sessietokens.
 */
export function exporteerAccount(accountId) {
  const profiel = db.prepare("SELECT * FROM profiles WHERE id = ?").get(accountId);
  const account = db
    .prepare("SELECT id, email, created_at, updated_at FROM auth_accounts WHERE id = ?")
    .get(accountId);
  if (!profiel && !account) return null;

  const pak = (sql) => {
    try {
      return db.prepare(sql).all(accountId);
    } catch {
      return [];
    }
  };

  const schoon = (rij) => {
    if (!rij) return rij;
    const { password_hash, verification_token_hash, verification_expires_at, ...rest } = rij;
    return rest;
  };

  return {
    uitgevoerdOp: new Date().toISOString(),
    toelichting:
      `Dit bestand bevat de gegevens die ${brand.name} van je account bewaart. ` +
      "Wachtwoorden en sessietokens staan er niet in; die zijn gehasht of verlopen.",
    account: schoon(account),
    profiel: profiel || null,
    reacties: pak("SELECT * FROM motion_comments WHERE user_id = ? ORDER BY created_at"),
    stemmen: pak("SELECT * FROM motion_votes WHERE user_id = ? ORDER BY created_at"),
    handtekeningen: pak("SELECT * FROM motion_signatures WHERE user_id = ? ORDER BY created_at"),
    opgepakteMoties: pak("SELECT * FROM motion_takeups WHERE user_id = ? ORDER BY created_at"),
    reactieLikes: pak("SELECT * FROM comment_upvotes WHERE user_id = ?"),
    reactieDislikes: pak("SELECT * FROM comment_downvotes WHERE user_id = ?"),
    activiteiten: pak("SELECT * FROM user_activities WHERE user_id = ? ORDER BY created_at"),
    notificaties: pak("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at"),
    ingediendeMoties: pak("SELECT * FROM motions WHERE user_id = ? ORDER BY created_at"),
  };
}

/**
 * Verwijder een account en breek de koppeling met openbare inhoud.
 *
 * Reacties blijven staan met user_id NULL (de UI toont dan "Account
 * verwijderd"). Stemmen, handtekeningen, likes, notificaties en
 * activiteiten zijn aan het account gebonden en verdwijnen mee.
 */
export function verwijderAccount(accountId, { reden = "verzoek" } = {}) {
  const profiel = db.prepare("SELECT * FROM profiles WHERE id = ?").get(accountId);
  const account = db
    .prepare("SELECT id, email FROM auth_accounts WHERE id = ?")
    .get(accountId);

  if (!profiel && !account) return null;

  const verwijder = (sql) => {
    try {
      return db.prepare(sql).run(accountId).changes;
    } catch {
      return 0;
    }
  };

  let geanonimiseerd = 0;
  db.exec("BEGIN");
  try {
    geanonimiseerd = verwijder("UPDATE motion_comments SET user_id = NULL WHERE user_id = ?");
    verwijder("UPDATE motions SET user_id = NULL, author = 'Account verwijderd' WHERE user_id = ?");

    verwijder("DELETE FROM motion_votes WHERE user_id = ?");
    verwijder("DELETE FROM motion_signatures WHERE user_id = ?");
    verwijder("DELETE FROM motion_takeups WHERE user_id = ?");
    verwijder("DELETE FROM comment_upvotes WHERE user_id = ?");
    verwijder("DELETE FROM comment_downvotes WHERE user_id = ?");
    verwijder("DELETE FROM notifications WHERE user_id = ?");
    verwijder("DELETE FROM user_activities WHERE user_id = ?");

    verwijder("DELETE FROM auth_sessions WHERE account_id = ?");
    verwijder("DELETE FROM auth_password_resets WHERE account_id = ?");
    if (account?.email) {
      db.prepare("DELETE FROM auth_password_resets WHERE email_normalized = ?").run(
        String(account.email).toLowerCase(),
      );
    }

    if (profiel) {
      verwijderUpload(profiel.avatar_url, "avatars");
      verwijderUpload(profiel.verification_document_url, "motion-attachments");
      db.prepare("DELETE FROM profiles WHERE id = ?").run(accountId);
    }
    db.prepare("DELETE FROM auth_accounts WHERE id = ?").run(accountId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { accountId, email: account?.email || null, geanonimiseerdeReacties: geanonimiseerd, reden };
}

/**
 * Reacties ouder dan 24 maanden verdwijnen. Antwoorden op een verdwenen
 * reactie gaan mee, zodat er geen losse takken overblijven.
 */
export function ruimOudeReactiesOp(nu = new Date()) {
  const grens = isoOp(nu.getTime() - REACTIE_MAANDEN * 30 * DAG_MS);
  let verwijderd = 0;
  const oud = db
    .prepare("SELECT id FROM motion_comments WHERE created_at IS NOT NULL AND created_at < ?")
    .all(grens);
  if (!oud.length) return 0;
  const verwijderReactie = db.prepare("DELETE FROM motion_comments WHERE id = ?");
  for (const rij of oud) {
    verwijderd += verwijderReactie.run(rij.id).changes;
  }
  // Ruim reacties op waarvan de moederreactie niet meer bestaat.
  verwijderd += db
    .prepare(
      `DELETE FROM motion_comments
       WHERE parent_comment_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM motion_comments p WHERE p.id = motion_comments.parent_comment_id)`,
    )
    .run().changes;
  return verwijderd;
}

function stuurWaarschuwing(profiel, accountEmail) {
  const naam = profiel.display_name || profiel.full_name || profiel.username || "";
  const tekst = [
    `Hoi${naam ? ` ${naam}` : ""},`,
    "",
    `Je ${brand.name}-account is al bijna een jaar niet gebruikt. Over dertig dagen wordt het`,
    "opgeschond: je account en de gegevens die aan je account hangen (stemmen, likes,",
    "handtekeningen, notificaties) worden verwijderd.",
    "",
    "Je reacties blijven nog staan tot ze twee jaar oud zijn, maar zonder je naam:",
    "andere bezoekers zien dan \"Account verwijderd\".",
    "",
    `Wil je je account houden? Log dan in op ${brand.publicUrl}. Eén bezoek is genoeg`,
    "om de klok opnieuw te laten lopen.",
    "",
    "Je kunt nu ook je gegevens downloaden of je account zelf verwijderen via je profiel.",
    "",
    `Het team van ${brand.name}`,
  ].join("\n");

  return sendMailSafe({
    to: accountEmail,
    subject: `Je ${brand.name}-account wordt over 30 dagen opgeschoond`,
    text: tekst,
    html: `<p>${tekst.replace(/\n/g, "<br>")}</p>`,
  });
}

/**
 * De dagelijkse ronde: waarschuwen, opschonen en oude reacties wissen.
 * Geeft een samenvatting terug zodat de serverlog laat zien wat er gebeurd is.
 */
export async function ruimAvgOp(nu = new Date()) {
  const inactiefGrens = isoOp(nu.getTime() - INACTIEF_DAGEN * DAG_MS);
  const waarschuwGrens = isoOp(nu.getTime() - WAARSCHUWING_DAGEN * DAG_MS);

  const kandidaten = db
    .prepare(
      `SELECT * FROM profiles
       WHERE COALESCE(last_active_at, updated_at, created_at) < ?`,
    )
    .all(inactiefGrens)
    .filter((p) => !isBeschermd(p));

  let verwijderdAccounts = 0;
  for (const profiel of kandidaten) {
    try {
      verwijderAccount(profiel.id, { reden: "inactiviteit" });
      verwijderdAccounts += 1;
    } catch (err) {
      console.error("[avg] account opschonen mislukt:", profiel.id, err?.message || err);
    }
  }

  // Waarschuwing voor accounts die over ongeveer dertig dagen aan de beurt zijn.
  const teWaarschuwen = db
    .prepare(
      `SELECT * FROM profiles
       WHERE COALESCE(last_active_at, updated_at, created_at) < ?
         AND COALESCE(last_active_at, updated_at, created_at) >= ?
         AND (inactivity_warning_sent_at IS NULL OR inactivity_warning_sent_at = '')
         AND (account_status IS NULL OR account_status != 'blocked')`,
    )
    .all(waarschuwGrens, inactiefGrens)
    .filter((p) => !isBeschermd(p));

  let gewaarschuwd = 0;
  for (const profiel of teWaarschuwen) {
    const account = db
      .prepare("SELECT email FROM auth_accounts WHERE id = ?")
      .get(profiel.id);
    if (!account || !account.email) continue;
    try {
      await stuurWaarschuwing(profiel, account.email);
      db.prepare("UPDATE profiles SET inactivity_warning_sent_at = ? WHERE id = ?").run(
        nu.toISOString(),
        profiel.id,
      );
      gewaarschuwd += 1;
    } catch (err) {
      console.error("[avg] waarschuwingsmail mislukt:", profiel.id, err?.message || err);
    }
  }

  const verwijderdeReacties = ruimOudeReactiesOp(nu);

  // Opgeruimde sessies en wachtwoordresetverzoeken.
  let sessies = 0;
  try {
    sessies = db
      .prepare("DELETE FROM auth_sessions WHERE expires_at IS NOT NULL AND expires_at < ?")
      .run(nu.toISOString()).changes;
  } catch {
    sessies = 0;
  }

  return {
    verwijderdAccounts,
    gewaarschuwd,
    verwijderdeReacties,
    opgeruimdeSessies: sessies,
  };
}

/** Start de dagelijkse AVG-ronde. Na een korte aanloop, daarna elke 24 uur. */
export function startAvgOpruiming() {
  const loop = async () => {
    try {
      const uitkomst = await ruimAvgOp();
      if (
        uitkomst.verwijderdAccounts ||
        uitkomst.gewaarschuwd ||
        uitkomst.verwijderdeReacties
      ) {
        console.log(
          "[comotie-api] AVG-opruiming: " +
            uitkomst.verwijderdAccounts +
            " account(s), " +
            uitkomst.gewaarschuwd +
            " waarschuwing(en), " +
            uitkomst.verwijderdeReacties +
            " reactie(s)",
        );
      }
    } catch (err) {
      console.error("[comotie-api] AVG-opruiming mislukt:", err?.message || err);
    }
  };
  setTimeout(loop, 120 * 1000);
  setInterval(loop, 24 * 3600 * 1000);
}
