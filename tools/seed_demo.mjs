#!/usr/bin/env node
// Zet drie verzonnen moties in de database, zodat een lege fork meteen laat
// zien dat stemmen, reageren en zoeken werken.
//
//   node tools/seed_demo.mjs            (proefrun, schrijft niets)
//   node tools/seed_demo.mjs --write
//
// De moties zijn voorbeelddata: de titels beginnen met [DEMO] en de korte
// beschrijving zegt het zelf. Ze hebben niets met een echte gemeente te
// maken. De gemeentenaam is wel een naam die in api/src/municipalities.json
// staat, want anders valt de motie buiten de gemeentefilter.
//
// Idempotent op id: een motie die al bestaat wordt overgeslagen.
//
// Database en omgevingsbestand werken zoals bij de API: COMOTIE_DATA_DIR,
// anders api/data; api/.env wordt gelezen als hij bestaat.

import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

/** Leest api/.env, met dezelfde regels als api/src/env.js. Overschrijft niets. */
function loadApiEnv() {
  const pad = join(ROOT, "api", ".env");
  if (!existsSync(pad)) return;
  for (const regel of readFileSync(pad, "utf8").split(/\r?\n/)) {
    const schoon = regel.trim();
    if (!schoon || schoon.startsWith("#")) continue;
    const eq = schoon.indexOf("=");
    if (eq === -1) continue;
    const sleutel = schoon.slice(0, eq).trim();
    let waarde = schoon.slice(eq + 1).trim();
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

const DAG = 24 * 60 * 60 * 1000;

/** JJJJ-MM-DD, over `dagen` vanaf vandaag. */
function datum(dagen) {
  return new Date(Date.now() + dagen * DAG).toISOString().slice(0, 10);
}

// Gemeente: Breda staat in api/src/municipalities.json.
const GEMEENTE = "Breda";

// De beleidsvelden komen uit app/src/constants/policyFields.ts.
const DEMO = [
  {
    id: "demo-motie-groene-daken",
    title: "[DEMO] Groene daken voor alle schoolpleinen",
    short_description:
      "[DEMO] Voorbeelddata, geen echte gemeentemotie. Dit is verzonnen tekst om de site te leren kennen.",
    full_description:
      "[DEMO] Dit is voorbeelddata, geen gemeentemotie en geen besluit van " +
      "welke gemeente dan ook. De tekst dient alleen om te zien hoe een motie " +
      "met een beleidsveld en een status op de kaart en op de detailpagina staat. " +
      "Vervang haar door je eigen moties of verwijder deze records.",
    author: "Demo (voorbeelddata)",
    gemeente: GEMEENTE,
    category: "Milieubeheer",
    policy_fields: ["Milieubeheer", "Bouwen en wonen"],
    type: "burgermotie",
    status: "Ingediend",
    days_remaining: 30,
    voting_enabled: 1,
    is_draft: 0,
    submission_date: datum(-3),
    deadline_date: datum(27),
    submitter_name: "Demo-indieder",
    required_signatures: 100,
  },
  {
    id: "demo-motie-sportveldjes",
    title: "[DEMO] Sportveldjes open na schooltijd",
    short_description:
      "[DEMO] Voorbeelddata, geen echte gemeentemotie. Verzonnen onderwerp over buitenspelen na schooltijd.",
    full_description:
      "[DEMO] Voorbeelddata. Geen gemeentemotie, geen raadsvoorstel. De tekst " +
      "laat zien hoe een motie met twee beleidsvelden in de filterbalk verschijnt " +
      "en hoe een deadline in de kaart staat.",
    author: "Demo (voorbeelddata)",
    gemeente: GEMEENTE,
    category: "Sport en vrije tijd",
    policy_fields: ["Sport en vrije tijd", "Onderwijs en jeugd"],
    type: "burgermotie",
    status: "Zoekt steun",
    days_remaining: 14,
    voting_enabled: 1,
    is_draft: 0,
    submission_date: datum(-10),
    deadline_date: datum(14),
    submitter_name: "Demo-indieder",
    required_signatures: 50,
  },
  {
    id: "demo-motie-fietsroute",
    title: "[DEMO] Veilige fietsroute langs het station",
    short_description:
      "[DEMO] Voorbeelddata, geen echte gemeentemotie. Verzonnen onderwerp over een fietsroute.",
    full_description:
      "[DEMO] Voorbeelddata. Geen gemeentemotie. De motie staat op 'Verkeer en " +
      "vervoer' en laat zien hoe een motie zonder uitnodiging tot stemming " +
      "toch in het overzicht bekend is.",
    author: "Demo (voorbeelddata)",
    gemeente: GEMEENTE,
    category: "Verkeer en vervoer",
    policy_fields: ["Verkeer en vervoer"],
    type: "burgerinitiatief",
    status: "Ingediend",
    days_remaining: 21,
    voting_enabled: 1,
    is_draft: 0,
    submission_date: datum(-5),
    deadline_date: datum(21),
    submitter_name: "Demo-indieder",
    required_signatures: 250,
  },
];

/** Zelfde functie als generateSlug in app/src/lib/supabase.ts. */
function generateSlug(titel) {
  return String(titel)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

// ------------------------------------------------------------ controle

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

function main() {
  const schrijven = process.argv.includes("--write");
  const dryRun = !schrijven;  // Controleer de demo-data zelf: als een veld ontbreekt is dat een fout in
  // dit script, niet in de invoer van de gebruiker.
  for (const motie of DEMO) {
    const mist = VERPLICHT.filter(
      (veld) => motie[veld] === undefined || motie[veld] === null || motie[veld] === "",
    );
    if (mist.length) {
      console.error(`Onvolledige demo-motie ${motie.id}: mist ${mist.join(", ")}`);
      process.exit(2);
    }
  }

  if (!existsSync(DB_PATH)) {
    console.error(`Geen database op ${DB_PATH}.`);
    console.error("Start de API één keer (node api/src/server.js), dan maakt hij het schema aan.");
    process.exit(2);
  }

  const db = new DatabaseSync(DB_PATH, { readOnly: !schrijven });
  const tabel = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'motions'")
    .get();
  if (!tabel) {
    console.error("De tabel motions bestaat niet. Start de API één keer zodat het schema wordt aangemaakt.");
    process.exit(2);
  }

  const kolommen = new Set(
    db.prepare("PRAGMA table_info(motions)").all().map((k) => k.name),
  );

  let nieuw = 0;
  let overgeslagen = 0;
  const nu = new Date().toISOString();

  for (const motie of DEMO) {
    const bestaat = db.prepare("SELECT id FROM motions WHERE id = ?").get(motie.id);
    if (bestaat) {
      overgeslagen++;
      console.log(`overslaan  ${motie.id}: bestaat al`);
      continue;
    }

    const waarden = {
      ...motie,
      // De filter in de app leest policy_fields met JSON.parse.
      policy_fields: JSON.stringify(motie.policy_fields),
      // Een motie zonder slug is in de app niet via een eigen link te openen.
      slug: generateSlug(motie.title),
      created_at: nu,
      updated_at: nu,
    };

    const velden = Object.keys(waarden).filter((v) => kolommen.has(v));
    console.log(`${dryRun ? "zou nieuw" : "nieuw    "}  ${motie.id}`);

    if (!dryRun) {
      const sql =
        `INSERT INTO motions (${velden.join(", ")}) ` +
        `VALUES (${velden.map(() => "?").join(", ")})`;
      db.prepare(sql).run(...velden.map((v) => waarden[v] ?? null));
    }
    nieuw++;
  }

  console.log("");
  console.log(
    `${dryRun ? "PROEFRUN, niets geschreven" : "Geschreven"} — nieuw: ${nieuw}, overgeslagen: ${overgeslagen}`,
  );
  if (dryRun) console.log("Zo schrijf je echt: voeg --write toe.");
  db.close();
}

main();
