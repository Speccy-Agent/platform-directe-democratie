// SQLite-verbinding + schema, via de ingebouwde node:sqlite van Node 22+.
// Geen native dependencies, dus niets om te compileren op de VPS.

import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export const DATA_DIR = process.env.COMOTIE_DATA_DIR || join(__dirname, "..", "data");
export const FILES_DIR = join(DATA_DIR, "files");
export const UPLOADS_DIR = join(DATA_DIR, "uploads");
export const DB_PATH = join(DATA_DIR, "comotie.db");

mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(FILES_DIR, { recursive: true });
mkdirSync(UPLOADS_DIR, { recursive: true });

// Per bucket een map. Zonder deze map faalt elke upload met ENOENT,
// omdat de opslagmap alleen de bovenste laag aanmaakt.
for (const bucket of ["avatars", "motion-attachments", "images"]) {
  mkdirSync(join(UPLOADS_DIR, bucket), { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA busy_timeout = 5000;");
db.exec("PRAGMA foreign_keys = OFF;");

// Migraties voor bestaande databases.
//
// SQLite kent geen "ADD COLUMN IF NOT EXISTS": de CREATE TABLE in
// schema.sql raakt een bestaande tabel niet. Daarom voegen we nieuwe
// kolommen apart toe, met een controle op de huidige kolommen.
//
// Dit draait VÓÓR schema.sql, en dat is belangrijk: schema.sql maakt
// ook indexen, en een index op een kolom die nog ontbreekt (zoals
// motion_datum) laat de hele db.exec falen. Met de migratie eerst
// bestaat de kolom al als de index wordt gemaakt.
//
// Een tabel die nog niet bestaat laten we over: die maakt schema.sql
// zelf, met alle kolommen erin.
function addColumnIfMissing(table, column, definition) {
  if (!tableExists(table)) return false;
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (cols.some((c) => c.name === column)) return false;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  return true;
}

// De volledige tekst van het motie-stuk, uit de PDF gehaald.
addColumnIfMissing("gemeente_moties", "document_text", "TEXT");
addColumnIfMissing("gemeente_moties", "document_text_status", "TEXT");

// De burger-vriendelijke versie van de motietekst. Die wordt in bulk
// gegenereerd op de desktop (een LLM op de GPU) en teruggeschreven.
// "simple_status" loopt van "bezig" naar "ok" of "leeg".
addColumnIfMissing("gemeente_moties", "simple_description", "TEXT");
addColumnIfMissing("gemeente_moties", "simple_status", "TEXT");

// De ruwe tekst uit het NotuBiz-tekstvenster. De datumbackfill leest
// deze kolom rechtstreeks uit SQLite, dus hij moet bestaan. Hij staat
// bewust niet in columns.json: de API hoeft hem niet te kunnen filteren.
addColumnIfMissing("gemeente_moties", "tekst_venster", "TEXT");

// De eigenaar van een burger-motie. De server vult deze kolom zelf af,
// bij het aanmaken van de motie; de client mag hem niet zetten.
//
// De bestaande platformmoties (id 'nb-<notubiz_id>') blijven leeg: die
// komen uit het gemeentelijke archief en hebben geen burger-eigenaar.
addColumnIfMissing("motions", "user_id", "TEXT");

// AVG: laatste activiteit en de datum waarop de waarschuwing voor
// opschoning is verstuurd. Beide alleen server-side; de client hoeft ze
// niet te kunnen filteren.
addColumnIfMissing("profiles", "last_active_at", "TEXT");
addColumnIfMissing("profiles", "inactivity_warning_sent_at", "TEXT");

// De datum waarop de motie is ingediend, genormaliseerd naar 'YYYY-MM-DD'.
// "motion_date" is geen betrouwbare datum: sommige rijen bevatten een
// vergaderingstekst ("Moties (Gemeenteraad 11-11-2014)"), andere zijn leeg.
// Voor de retentieregel hebben we dus een echte datumkolom nodig.
addColumnIfMissing("gemeente_moties", "motion_datum", "TEXT");

// De canonieke beleidsveldcategorie van de archiefmotie. De ruwe kolom
// "beleidsveld" bevat per gemeente eigen waarden (commissies,
// afkortingen) en is voor de meeste gemeenten leeg. "policy_field" is
// de genormaliseerde uitkomst: altijd een van de veertien beleidsvelden
// uit de taxonomie, of leeg als het onderwerp niet te bepalen is.
addColumnIfMissing("gemeente_moties", "policy_field", "TEXT");

// Het externe bewijs van de status: de besluitenlijst, het raadsverslag
// of het statusoverzicht van de raad van de doelgemeente waarin de motie
// is aangenomen of verworpen.
//
// "main_document_url" blijft de oorspronkelijke motiebron (het PDF dat
// via NotuBiz binnenkwam). Daarom staat het statusbewijs in een apart
// veld: het overschrijven van main_document_url zou de motiebron
// verliezen.
addColumnIfMissing("gemeente_moties", "status_bron", "TEXT");

// De datum van de raadsvergadering waarin de motie is behandeld.
// "motion_date" is het ruwe bronveld en bevat soms vergaderingstekst;
// "motion_datum" is de genormaliseerde indatum. Deze derde datum is
// de datum van de beslissende raadsvergadering zelf.
addColumnIfMissing("gemeente_moties", "raadsvergaderingsdatum", "TEXT");

// Schema is idempotent, dus dit mag bij elke start. De tabelontwerp
// raakt bestaande tabellen niet; de migraties hierboven vullen de
// ontbrekende kolommen aan.
const schema = readFileSync(join(__dirname, "schema.sql"), "utf8");
db.exec(schema);

// De retentieregels van het gemeentelijke archief.
//
// Het archief toont niet alles. Een motie van meer dan twee jaar geleden
// blijft alleen zichtbaar als er iets mee gebeurd is: een raadsstemming,
// reacties, stemmen, handtekeningen of andere burgeractiviteit. Oude
// moties zonder activiteit verdwijnen uit het overzicht.
//
// De regels staan in views, zodat de API, de teller in de gemeentetabel
// en het opschoning-script dezelfde grens gebruiken.
// Index op de eigenaar van een motie: de notificaties zoeken daarop.
db.exec(
  "CREATE INDEX IF NOT EXISTS idx_motions_user_id ON motions (user_id);",
);

// De retentieregels staan in src/retentie.js, zodat api/tools/
// controle_retentie.py de SQL kan vergelijken met die in
// scraper/archief_beheer.py zonder de database aan te raken.
import {
  RETENTIE_VIEW_SQL,
  MOTIONS_VIEW_SQL,
} from "./retentie.js";

// SQLite kent geen "CREATE OR REPLACE VIEW": een bestaande view wordt
// daarom niet gewijzigd door CREATE VIEW IF NOT EXISTS. Om de nieuwe
// retentieregel live te krijgen moeten de views echt vervangen worden.
//
// We doen dat alleen als de definitie afwijkt, en binnen een transactie,
// zodat lezers nooit een half vervangen archief zien.
function viewIsActueel(naam, sql) {
  const rij = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'view' AND name = ?")
    .get(naam);
  if (!rij || !rij.sql) return false;
  const norm = (s) => s.trim().replace(/\s+/g, " ").trim();
  return norm(rij.sql) === norm(sql);
}

function zetRetentieViews() {
  const views = [
    ["gemeente_moties_zichtbaar", RETENTIE_VIEW_SQL],
    ["motions_zichtbaar", MOTIONS_VIEW_SQL],
  ];
  if (views.every(([naam, sql]) => viewIsActueel(naam, sql))) return false;
  db.exec("BEGIN;");
  try {
    // motions_zichtbaar eerst: die verwijst naar de gemeente-view.
    db.exec("DROP VIEW IF EXISTS motions_zichtbaar;");
    db.exec("DROP VIEW IF EXISTS gemeente_moties_zichtbaar;");
    db.exec(`${RETENTIE_VIEW_SQL};`);
    db.exec(`${MOTIONS_VIEW_SQL};`);
    db.exec("COMMIT;");
  } catch (e) {
    db.exec("ROLLBACK;");
    throw e;
  }
  return true;
}

const viewsBijgewerkt = zetRetentieViews();
if (viewsBijgewerkt) {
  console.log("retentieviews vervangen met de nieuwe regels");
}

// Kolomtypes per tabel, gebruikt om booleans/nummers correct terug te geven.
export const COLUMN_TYPES = JSON.parse(
  readFileSync(join(__dirname, "columns.json"), "utf8"),
);

export function hasView(name) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='view' AND name=?")
    .get(name);
  return !!row;
}

export function tableExists(name) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    .get(name);
  return !!row;
}

/** Vul ontbrekende kolomwaarden aan met hun default. */
export function withDefaults(table, row) {
  const types = COLUMN_TYPES[table] || {};
  const out = { ...row };
  const now = new Date().toISOString();
  for (const [col, meta] of Object.entries(types)) {
    if (out[col] === undefined || out[col] === null) {
      if (col === "created_at" || col === "updated_at" || col === "uploaded_at" || col === "signed_at") {
        out[col] = now;
      } else if (col === "is_draft") {
        out[col] = 0;
      } else if (col === "voting_enabled") {
        out[col] = 1;
      } else if (col === "is_admin") {
        out[col] = 0;
      } else if (col === "read_status") {
        out[col] = 0;
      } else if (col === "upvotes" || col === "downvotes" || col === "days_remaining" || col === "participant_count" || col === "reaction_count") {
        out[col] = 0;
      }
    }
  }
  return out;
}
