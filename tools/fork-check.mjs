#!/usr/bin/env node
// Zelfcontrole na het clonen: wat is er nog niet ingesteld?
//
//   node tools/fork-check.mjs
//
// Per regel één oordeel: OK, LET OP of BLOKKER, met uitleg erachter.
// Exitcode 0 als er geen blokkers zijn, 1 als die er wel zijn.
//
// Het script leest en opent de database alleen om te tellen wat erin staat.
// Het schrijft nooit.

import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const API_ENV = join(ROOT, "api", ".env");
const APP_ENV = join(ROOT, "app", ".env");

let blokkers = 0;
let waarschuwingen = 0;

function meld(soort, tekst, uitleg) {
  if (soort === "BLOKKER") blokkers++;
  if (soort === "LET OP") waarschuwingen++;
  const label = soort === "LET OP" ? "LET OP " : soort.padEnd(7);
  console.log(`${label} ${tekst}`);
  if (uitleg) console.log(`         ${uitleg}`);
}

/** Leest een KEY=VALUE-bestand, met dezelfde regels als api/src/env.js. */
function leesEnv(pad) {
  const out = {};
  if (!existsSync(pad)) return out;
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
    if (sleutel) out[sleutel] = waarde;
  }
  return out;
}

/** De waarde zoals de API hem ziet: env van de shell gaat voor api/.env. */
function waardeVoor(sleutel, uitBestand) {
  if (process.env[sleutel] !== undefined && process.env[sleutel] !== "") {
    return process.env[sleutel];
  }
  return uitBestand[sleutel] || "";
}

// ------------------------------------------------------------ 1. api/.env

const apiEnvBestaat = existsSync(API_ENV);
const apiEnv = leesEnv(API_ENV);

if (!apiEnvBestaat) {
  meld("BLOKKER", "api/.env ontbreekt", "kopieer .env.example naar api/.env");
} else {
  meld("OK", "api/.env staat er");
}

// ------------------------------------------------------------ 2. de naam

const brandName = waardeVoor("BRAND_NAME", apiEnv) || "CoMotie";
if (brandName === "CoMotie") {
  meld(
    "LET OP",
    "je draait nog onder de naam CoMotie",
    "zet BRAND_NAME in api/.env (en VITE_BRAND_NAME in app/.env) op je eigen naam; zie docs/BRANDING.md",
  );
} else if (!apiEnvBestaat) {
  meld("LET OP", `BRAND_NAME=${brandName} komt uit de omgeving, niet uit api/.env`);
} else {
  meld("OK", `de naam is ${brandName}`);
}

// De frontend heeft zijn eigen env-vars; Vite leest api/.env niet.
const appEnv = leesEnv(APP_ENV);
const appBrand = appEnv.VITE_BRAND_NAME || "CoMotie";
if (!existsSync(APP_ENV)) {
  meld(
    "LET OP",
    "app/.env ontbreekt",
    "de frontend valt dan terug op de naam CoMotie; zet VITE_BRAND_NAME in app/.env",
  );
} else if (appBrand === "CoMotie" && brandName !== "CoMotie") {
  meld(
    "LET OP",
    "de frontend heet nog CoMotie terwijl de API al een andere naam heeft",
    "zet VITE_BRAND_NAME in app/.env; de frontend leest api/.env niet",
  );
} else {
  meld("OK", `de frontend heet ${appBrand}`);
}

// ------------------------------------------------------------ 3. mail

const mailMode = (waardeVoor("COMOTIE_MAIL_MODE", apiEnv) || "smtp").toLowerCase();
const smtpHost = waardeVoor("COMOTIE_MAIL_SMTP_HOST", apiEnv);

if (mailMode === "console") {
  meld(
    "LET OP",
    "mail wordt niet verstuurd, alleen gelogd",
    "COMOTIE_MAIL_MODE=console: aanmelden en wachtwoord resetten werken, maar er komt geen mail aan. Zet smtp plus een COMOTIE_MAIL_SMTP_HOST als je echt wilt versturen",
  );
} else if (mailMode === "smtp") {
  if (!smtpHost) {
    meld(
      "BLOKKER",
      "mail staat op smtp maar COMOTIE_MAIL_SMTP_HOST ontbreekt",
      "zonder relay weigert de mailmodule; zet COMOTIE_MAIL_MODE=console voor lokaal testwerk",
    );
  } else {
    meld("OK", `mail gaat via smtp naar ${smtpHost}`);
  }
} else {
  meld(
    "BLOKKER",
    `COMOTIE_MAIL_MODE="${mailMode}" is geen geldige waarde`,
    "kies smtp of console",
  );
}

// ------------------------------------------------------------ 4. database

const dataDir = waardeVoor("COMOTIE_DATA_DIR", apiEnv) || join(ROOT, "api", "data");
const dbPad = join(dataDir, "comotie.db");

if (!existsSync(dbPad)) {
  meld(
    "LET OP",
    "er is nog geen database",
    "start de API één keer (node api/src/server.js); daarna: node tools/seed_demo.mjs --write of importeer je eigen moties met tools/import_motions.mjs",
  );
} else {
  let aantal = null;
  try {
    const db = new DatabaseSync(dbPad, { readOnly: true });
    const tabel = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'motions'")
      .get();
    if (tabel) aantal = Number(db.prepare("SELECT COUNT(*) AS n FROM motions").get().n);
    db.close();
  } catch (e) {
    meld("BLOKKER", "de database is niet te openen", e.message);
  }
  if (aantal === null) {
    meld(
      "LET OP",
      "de database heeft nog geen motions-tabel",
      "start de API één keer; die maakt het schema aan",
    );
  } else if (aantal === 0) {
    meld(
      "LET OP",
      "de database is leeg",
      "draai tools/seed_demo.mjs --write of importeer je eigen moties met tools/import_motions.mjs",
    );
  } else {
    meld("OK", `de database heeft ${aantal} ${aantal === 1 ? "motie" : "moties"}`);
  }
}

// ------------------------------------------------------------ 5. licentie

if (existsSync(join(ROOT, "LICENSE"))) {
  meld("OK", "LICENSE staat er");
} else {
  meld("BLOKKER", "LICENSE ontbreekt", "de AGPL-3.0-tekst hoort bij deze code");
}

// ------------------------------------------------------------ 6. frontend

if (existsSync(join(ROOT, "app", "node_modules"))) {
  meld("OK", "app/node_modules staat er");
} else {
  meld("LET OP", "app/node_modules ontbreekt", "draai npm ci in app/");
}

// ------------------------------------------------------------ slot

console.log("");
console.log(
  blokkers
    ? `${blokkers} blokker(s), ${waarschuwingen} waarschuwing(en). Los de blokkers op en draai dit script opnieuw.`
    : `Geen blokkers, ${waarschuwingen} waarschuwing(en). De site kan draaien; de waarschuwingen hierboven zijn de dingen die je nog wilt instellen.`,
);

process.exit(blokkers ? 1 : 0);
