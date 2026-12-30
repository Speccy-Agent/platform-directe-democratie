// Canonieële gemeentenlijst en normalisatie van gemeentenamen.
//
// De lijst komt uit municipalities.json (tools/build_municipalities.py) en
// bevat de officiële gemeentenaam, de slug die de rest van het systeem
// gebruikt (zelfde conventie als de tabel `gemeenten` op de VPS) en de
// overige schrijfwijzen van die gemeente (aliases).
//
// Met normaliseren() wordt elke schrijfwijze van een gemeente naar
// dezelfde canonieke naam en slug vertaald:
//
//   "Breda"            -> { name: "Breda", slug: "breda" }
//   "Gemeente Breda"   -> { name: "Breda", slug: "breda" }
//   "breda"            -> { name: "Breda", slug: "breda" }
//   "Den Haag"         -> { name: "Den Haag", slug: "den-haag" }
//   "denhaag"          -> { name: "Den Haag", slug: "den-haag" }
//
// Zo hoeft de rest van de code nooit te gissen of twee strings dezelfde
// gemeente beschrijven.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {{ name: string, slug: string, aliases?: string[] }[]} */
export const MUNICIPALITIES = JSON.parse(
  readFileSync(join(__dirname, "municipalities.json"), "utf8"),
);

/**
 * Geografische coördinaten per slug (breedtegraad, lengtegraad).
 *
 * Het bestand municipality-coords.json wordt gegenereerd door
 * tools/build_municipality_coords.py. Het is optioneel: ontbreekt het, dan
 * werkt alles gewoon zonder locatiefunctie.
 *
 * @type {{ slug: string, lat: number, lon: number }[]}
 */
export const MUNICIPALITY_COORDS = (() => {
  try {
    return JSON.parse(
      readFileSync(join(__dirname, "municipality-coords.json"), "utf8"),
    );
  } catch {
    return [];
  }
})();

/** Index van slug -> { lat, lon }. */
const coordsBySlug = new Map(
  MUNICIPALITY_COORDS.map((c) => [c.slug, { lat: c.lat, lon: c.lon }]),
);

/**
 * Normaliseer een tekst naar een vergelijkingssleutel:
 * kleine letters, geen accenten, alleen alfanumeriek, spaties samengevouwd.
 */
function key(value) {
  return String(value == null ? "" : value)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Haal het voorvoegsel "Gemeente " weg. */
function stripPrefix(value) {
  const s = String(value == null ? "" : value).trim();
  return /^gemeente\s+/i.test(s) ? s.replace(/^gemeente\s+/i, "") : s;
}

// index op slug
const bySlug = new Map();
// index op genormaliseerde naam
const byName = new Map();
// index op alias (bijv. slug-vorm of naam zonder kwalificatie)
const byAlias = new Map();

function addAlias(alias, entry) {
  const k = key(alias);
  if (!k) return;
  // Een alias die al door een andere gemeente bezet is, overslaan:
  // "Bergen" mag niet naar "Bergen (LB)" wijzen.
  if (byAlias.has(k) && byAlias.get(k).slug !== entry.slug) return;
  byAlias.set(k, entry);
}

for (const entry of MUNICIPALITIES) {
  bySlug.set(entry.slug, entry);
  byName.set(key(entry.name), entry);
  addAlias(entry.slug, entry);
  addAlias(stripPrefix(entry.name), entry);

  // Naam zonder kwalificatie als alias, alleen als die uniek is.
  const withoutQualifier = entry.name.replace(/\s*\([^)]*\)\s*/g, "").trim();
  if (withoutQualifier && withoutQualifier !== entry.name) {
    addAlias(withoutQualifier, entry);
  }

  // De overige schrijfwijzen van deze gemeente (bv. de NotuBiz-subdomein
  // vorm "denhaag" van "den-haag").  De generator bepaalt welke schrijf-
  // wijze bij welke gemeente hoort, dus hier geen naam-matching meer.
  for (const alias of entry.aliases || []) {
    addAlias(alias, entry);
  }
}

/**
 * Normaliseer een gemeente-invoer naar de canonieke naam en slug.
 * Geeft null terug als de gemeente onbekend is.
 */
export function normalizeMunicipality(input) {
  const raw = String(input == null ? "" : input).trim();
  if (!raw) return null;

  // Slug exact.
  const direct = bySlug.get(raw.toLowerCase());
  if (direct) return { name: direct.name, slug: direct.slug };

  const stripped = stripPrefix(raw);
  const k = key(stripped);

  const exact = byName.get(k);
  if (exact) return { name: exact.name, slug: exact.slug };

  const alias = byAlias.get(k);
  if (alias) return { name: alias.name, slug: alias.slug };

  return null;
}

/** Alleen de canonieke naam, of null als onbekend. */
export function canonicalName(input) {
  const m = normalizeMunicipality(input);
  return m ? m.name : null;
}

/** Alleen de canonieke slug, of null als onbekend. */
export function canonicalSlug(input) {
  const m = normalizeMunicipality(input);
  return m ? m.slug : null;
}

/**
 * Zijn deze twee waarden dezelfde gemeente? Onbekende waarden tellen
 * niet als gelijk, zodat een onbekende gemeente nooit toegang geeft.
 */
export function sameMunicipality(a, b) {
  const ma = normalizeMunicipality(a);
  const mb = normalizeMunicipality(b);
  if (!ma || !mb) return false;
  return ma.slug === mb.slug;
}

/**
 * Alle schrijfwijzen waarmee een gemeente in de database kan staan.
 *
 * De filter op gemeente gebruikt deze lijst, zodat "Venlo",
 * "Gemeente Venlo" en "venlo" allemaal dezelfde gemeente raken.
 */
export function municipalityNameVariants(input) {
  const m = normalizeMunicipality(input);
  if (!m) return [];
  const entry = bySlug.get(m.slug);
  const out = new Set([m.name, "Gemeente " + m.name]);
  if (entry) {
    for (const alias of entry.aliases || []) out.add(alias);
  }
  return [...out];
}

/** De lijst zoals de frontend hem nodig heeft: [{ name, slug }]. */
export function municipalityList() {
  return MUNICIPALITIES.map((m) => ({ name: m.name, slug: m.slug }));
}

/** De coördinaten van één gemeente, of null als die niet bekend zijn. */
export function municipalityCoords(slug) {
  return coordsBySlug.get(slug) || null;
}

/**
 * De lijst van gemeenten waarvoor het archief moties bevat, met de
 * coördinaten wanneer die bekend zijn.
 *
 * De frontend gebruikt dit om de dichtstbijzijnde gemeente te bepalen
 * zonder dat er coördinaten naar de server hoeven te gaan.
 *
 * @param {{ slug: string, name: string, aantal: number }[]} withData
 */
export function municipalityListWithCoords(withData) {
  return withData.map((m) => {
    const c = coordsBySlug.get(m.slug);
    // De database bevat "Gemeente Venlo"; de canonieke lijst bevat "Venlo".
    // We geven de korte, canonieke naam terug.
    const canonical = bySlug.get(m.slug);
    return {
      slug: m.slug,
      name: canonical ? canonical.name : stripPrefix(m.name),
      aantal: m.aantal,
      lat: c ? c.lat : null,
      lon: c ? c.lon : null,
    };
  });
}
