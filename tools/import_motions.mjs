#!/usr/bin/env node
// Zet een JSON- of CSV-bestand met moties in de database.
//
//   node tools/import_motions.mjs moties.json
//   node tools/import_motions.mjs moties.json --write
//   node tools/import_motions.mjs moties.csv --write
//
// Zonder vlag gebeurt er niets: --dry-run is de default. Schrijven vereist
// --write. Er is geen enkele npm-dependency: alleen node:sqlite, net als de
// API.
//
// De database ligt op dezelfde plek als bij de API: COMOTIE_DATA_DIR, anders
// api/data. api/.env wordt gelezen, zodat je dezelfde instelling gebruikt als
// de API zonder hem te herhalen op de commandoregel.
//
// Wat dit script doet:
//
//   - elk record tegen de verplichte velden controleren, met alle meldingen
//     per record (het stopt niet bij de eerste fout);
//   - alleen geldige records schrijven, en dan in één transactie;
//   - een motie met een bestaande id overslaan (niet overschrijven);
//   - een ontbrekende slug genereren op dezelfde manier als generateSlug in
//     app/src/lib/supabase.ts.
//
// Wat dit script niet doet:
//
//   - het id omzetten naar een getal. De productie gebruikt notubiz_id als
//     externe sleutel, en dat is een mix van getallen en slug-achtige
//     strings. Elke waarde wordt één op één overgenomen.
//
// Verplicht zijn de kolommen die in api/src/columns.json niet nullable zijn,
// op twee na: days_remaining en voting_enabled zijn getallen die hier een
// veilige beginwaarde krijgen (0 en 1). Een ontbrekende slug wordt
// gegenereerd en telt dus niet als fout.

import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

/** Leest api/.env, met dezelfde regels als api/src/env.js. Overschrijft niets. */
function loadApiEnv() {
  const pad = join(ROOT, "api", ".env");
  if (!existsSync(pad)) return;
  for (const regel of readFileSync(pad, "utf8").split(/\r?\n/)) {
    const regel_ = regel.trim();
    if (!regel_ || regel_.startsWith("#")) continue;
    const eq = regel_.indexOf("=");
    if (eq === -1) continue;
    const sleutel = regel_.slice(0, eq).trim();
    let waarde = regel_.slice(eq + 1).trim();
    if (
      (waarde.startsWith('"') && waarde.endsWith('"')) ||
      (waarde.startsWith("'") && waarde.endsWith("'"))
    ) {
      waarde = waarde.slice(1, -1);
    }
    if (sleutel && !(sleutel in process.env)) process.env[sleutel] = waarde;
  }
}

loadApiEnv();

const DATA_DIR = process.env.COMOTIE_DATA_DIR || join(ROOT, "api", "data");
const DB_PATH = join(DATA_DIR, "comotie.db");

const VERPLICHT = [
  "id",
  "title",
  "short_description",
  "full_description",
  "author",
  "gemeente",
  "category",
  "type",
  "status",
];

// Velden die de API als getal of vlag verwacht en die met een beginwaarde
// gevuld worden als ze ontbreken. Zie de kop van dit bestand.
const BEGINWAARDE = {
  days_remaining: 0,
  voting_enabled: 1,
  is_draft: 0,
};

// Een veld dat een JSON-array kan zijn, wordt als JSON-tekst opgeslagen: de
// filter in de app leest policy_fields met JSON.parse.
const JSON_VELDEN = ["policy_fields", "privacy_settings", "notification_preferences"];

/** Zelfde functie als generateSlug in app/src/lib/supabase.ts. */
function generateSlug(titel) {
  return String(titel)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function isLeeg(waarde) {
  return (
    waarde === undefined ||
    waarde === null ||
    (typeof waarde === "string" && waarde.trim() === "")
  );
}

// ------------------------------------------------------------ inlezen

/** Eenvoudige CSV-lezer: komma, dubbele quotes, quotes ontdubbeld. */
function parseCsv(tekst) {
  const regels = [];
  let veld = "";
  let record = [];
  let inQuotes = false;

  const tekst_ = tekst.replace(/^\uFEFF/, "");
  for (let i = 0; i < tekst_.length; i++) {
    const teken = tekst_[i];
    if (inQuotes) {
      if (teken === '"') {
        if (tekst_[i + 1] === '"') {
          veld += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        veld += teken;
      }
      continue;
    }
    if (teken === '"') {
      inQuotes = true;
    } else if (teken === ",") {
      record.push(veld);
      veld = "";
    } else if (teken === "\n" || teken === "\r") {
      // \r\n als één regeleinde behandelen.
      if (teken === "\r" && tekst_[i + 1] === "\n") i++;
      record.push(veld);
      veld = "";
      if (record.some((v) => v.trim() !== "")) regels.push(record);
      record = [];
    } else {
      veld += teken;
    }
  }
  record.push(veld);
  if (record.some((v) => v.trim() !== "")) regels.push(record);

  if (!regels.length) return [];
  const koppen = regels[0].map((k) => k.trim());
  return regels.slice(1).map((waarden) => {
    const out = {};
    koppen.forEach((kop, i) => {
      if (!kop) return;
      out[kop] = waarden[i] ?? "";
    });
    return out;
  });
}

function leesBestand(pad) {
  const raw = readFileSync(pad, "utf8").replace(/^\uFEFF/, "");
  const isJson =
    pad.toLowerCase().endsWith(".json") || raw.trimStart().startsWith("{") ||
    raw.trimStart().startsWith("[");

  if (isJson) {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) return data;
    for (const sleutel of ["motions", "moties", "data", "items"]) {
      if (Array.isArray(data[sleutel])) return data[sleutel];
    }
    throw new Error(
      "Het JSON-bestand bevat geen lijst. Verwacht een array, of een object met " +
        'een van de sleutels "motions", "moties", "data" of "items".',
    );
  }
  return parseCsv(raw);
}

// ------------------------------------------------------------ controleren

/** Geeft de meldingen voor één record. Lege lijst = geldig. */
function controleer(record) {
  const meldingen = [];
  for (const veld of VERPLICHT) {
    if (isLeeg(record[veld])) meldingen.push(`mist ${veld}`);
  }
  if (!isLeeg(record.slug) && typeof record.slug !== "string") {
    meldingen.push("slug is geen tekst");
  }
  for (const veld of Object.keys(BEGINWAARDE)) {
    const waarde = record[veld];
    if (waarde === undefined || waarde === null || waarde === "") continue;
    if (!Number.isFinite(Number(waarde))) meldingen.push(`${veld} is geen getal`);
  }
  return meldingen;
}

/** Het record zoals het de database ingaat: defaultwaarden en slug erbij. */
function bereidVoor(record, kolommen) {
  const out = {};
  for (const [sleutel, waarde] of Object.entries(record)) {
    if (!kolommen.has(sleutel)) continue; // onbekende kolom: stil overslaan
    if (waarde === undefined || waarde === null) {
      out[sleutel] = null;
      continue;
    }
    if (JSON_VELDEN.includes(sleutel) && typeof waarde !== "string") {
      out[sleutel] = JSON.stringify(waarde);
      continue;
    }
    out[sleutel] = waarde;
  }
  if (isLeeg(out.slug) && !isLeeg(out.title)) out.slug = generateSlug(out.title);
  for (const [veld, waarde] of Object.entries(BEGINWAARDE)) {
    if (out[veld] === undefined || out[veld] === null || out[veld] === "") {
      out[veld] = waarde;
    }
  }
  // Het id is een tekstkolom. Een id dat in JSON als getal staat (12345) gaat
  // als tekst door, zodat er geen .0 achter komt te staan. Van een string-
  // id blijft elk teken staan: er wordt niet geparseerd en niet naar een
  // getal omgezet.
  if (typeof out.id === "number") out.id = String(out.id);
  const nu = new Date().toISOString();
  if (out.created_at === undefined) out.created_at = nu;
  if (out.updated_at === undefined) out.updated_at = nu;
  return out;
}

// ------------------------------------------------------------ hoofdprogramma

function main() {
  const args = process.argv.slice(2);
  const schrijven = args.includes("--write");
  const dryRun = args.includes("--dry-run") || !schrijven;
  const bestand = args.find((a) => !a.startsWith("-"));

  if (!bestand) {
    console.error("Gebruik: node tools/import_motions.mjs <bestand.json|.csv> [--write]");
    console.error("Zonder --write is dit een proefrun.");
    process.exit(2);
  }

  const pad = resolve(process.cwd(), bestand);
  if (!existsSync(pad)) {
    console.error(`Bestand niet gevonden: ${pad}`);
    process.exit(2);
  }

  let records;
  try {
    records = leesBestand(pad);
  } catch (e) {
    console.error(`Kon ${pad} niet lezen: ${e.message}`);
    process.exit(2);
  }

  const dbBestaat = existsSync(DB_PATH);
  if (schrijven && !dbBestaat) {
    console.error(`Geen database op ${DB_PATH}.`);
    console.error("Start de API één keer (node api/src/server.js), dan maakt hij het schema aan.");
    process.exit(2);
  }

  // In droge modus alleen lezen als het bestand bestaat; anders is de
  // database leeg en is elke id nieuw.
  let db = null;
  let kolommen = null;
  let bestaandeIds = new Set();

  if (dbBestaat) {
    db = new DatabaseSync(DB_PATH, { readOnly: !schrijven });
    try {
      const tabel = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'motions'")
        .get();
      if (!tabel) {
        console.error("De tabel motions bestaat nog niet. Start de API één keer zodat het schema wordt aangemaakt.");
        process.exit(2);
      }
      kolommen = new Set(
        db.prepare("PRAGMA table_info(motions)").all().map((k) => k.name),
      );
      for (const rij of db.prepare("SELECT id FROM motions").all()) {
        bestaandeIds.add(String(rij.id));
      }
    } catch (e) {
      console.error(`Database -- niet leesbaar: ${e.message}`);
      process.exit(2);
    }
  } else {
    // Droge run zonder database: de kolommen waarop we controleren zijn dan
    // die van een standaardschema. Zie api/src/schema.sql.
    kolommen = new Set([
      "id", "title", "short_description", "full_description", "author",
      "gemeente", "category", "type", "status", "policy_fields", "slug",
      "days_remaining", "voting_enabled", "is_draft", "created_at",
      "updated_at", "deadline_date", "submission_date", "submitter_name",
      "council_member_name", "party_name", "video_url", "video_type",
      "simplified_description", "required_signatures", "participant_count",
      "reaction_count", "user_id",
    ]);
  }

  const geldig = [];
  const ongeldig = [];
  let overgeslagen = 0;
  const gezienInBestand = new Set();

  records.forEach((record, i) => {
    const label = `record ${i + 1}`;
    const meldingen = controleer(record);

    if (meldingen.length) {
      ongeldig.push({ label, meldingen });
      console.log(`ongeldig  ${label}: ${meldingen.join(", ")}`);
      return;
    }

    const voorbereid = bereidVoor(record, kolommen);
    const id = String(voorbereid.id);

    if (gezienInBestand.has(id)) {
      const melding = `id ${id} komt dubbel voor in dit bestand`;
      ongeldig.push({ label, meldingen: [melding] });
      console.log(`ongeldig  ${label}: ${melding}`);
      return;
    }
    gezienInBestand.add(id);

    if (bestaandeIds.has(id)) {
      overgeslagen++;
      console.log(`overslaan  ${label}: id ${id} bestaat al`);
      return;
    }

    geldig.push({ label, id, waarden: voorbereid });
  });

  // ------------------------------------------------------------ schrijven
  let geschreven = 0;
  if (!dryRun && geldig.length) {
    const velden = [...new Set(geldig.flatMap((r) => Object.keys(r.waarden)))];
    const sql =
      `INSERT INTO motions (${velden.join(", ")}) ` +
      `VALUES (${velden.map((v) => "?").join(", ")})`;
    db.exec("BEGIN;");
    try {
      const stmt = db.prepare(sql);
      for (const rij of geldig) {
        stmt.run(...velden.map((v) => (rij.waarden[v] === undefined ? null : rij.waarden[v])));
        geschreven++;
        console.log(`nieuw     ${rij.label}: id ${rij.id}`);
      }
      db.exec("COMMIT;");
    } catch (e) {
      db.exec("ROLLBACK;");
      geschreven = 0;
      console.error(`Schrijven mislukt, niets weggeschreven: ${e.message}`);
      process.exit(1);
    }
  } else {
    for (const rij of geldig) console.log(`nieuw     ${rij.label}: id ${rij.id}`);
  }

  console.log("");
  console.log(
    `${dryRun ? "PROEFRUN, niets geschreven" : "Geschreven"} — ` +
      `nieuw: ${geldig.length}, overgeslagen: ${overgeslagen}, ongeldig: ${ongeldig.length}` +
      (dryRun ? "" : `, geschreven: ${geschreven}`),
  );
  if (dryRun) console.log("Zo schrijf je echt: voeg --write toe.");
  if (db) db.close();

  process.exit(ongeldig.length ? 1 : 0);
}

main();
