// Server-side SEO voor afzonderlijke moties.
//
// De frontend is een pure React-SPA. Zonder deze laag krijgt een
// zoekmachine alleen de generieke index.html, met een canonical naar een
// andere host en zonder één motietekst. Deze module levert per motie-URL
// een echte HTML-pagina:
//
//   - unieke title, description, canonical, Open Graph en Twitter-metadata;
//   - JSON-LD (GovernmentService + BreadcrumbList);
//   - de motietekst zelf, zodat zoekwoorden uit de motie vindbaar zijn.
//
// De React-app neemt de pagina in de browser over, precies zoals bij
// elke andere route. De crawlbare HTML staat er dus alleen tot de
// JavaScript geladen is.

import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { db } from "./db.js";
import { brand } from "./branding.js";

export const SITE_URL = brand.publicUrl;
const SITE_NAME = brand.name;
const DIST_DIR = process.env.COMOTIE_DIST_DIR || "/var/www/html/comotie/dist";

// De officiële tekst van een motie kan honderdduizenden tekens lang zijn.
// Wat daar voorbijgaat, is uitsluitend herhaling; het cap houdt de pagina
// hanteerbaar zonder de zoekwoorden van een normale motie te verliezen.
//
// Het cap geldt zowel voor de voorgerenderde tekst als voor de gegevens
// die naar de client gaan. Een pagina van een megabyte is voor een
// zoekmachine een dure pagina, en er zijn er 66.000.
const MAX_TEKEN_OFFICIEEL = 60000;

// De lengte van de description in de meta-tag en van de description in
// de structured data. De afkap gebeurt op een woordgrens, dus de
// afkaptekens tellen mee in deze limiet.
const MAX_TEKEN_DESCRIPTION = 155;
const MAX_TEKEN_STRUCTURED = 300;

// ---------------------------------------------------------------------------
// HTML-hulpmiddelen
// ---------------------------------------------------------------------------

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * Haal HTML-tags uit een tekst, net als de client (lib/utils.ts stripHtml).
 * De client en de server moeten dezelfde string opleveren, anders wisselt
 * de description elke keer tussen het server-antwoord en de Helmet-tag.
 */
export function stripHtml(value) {
  if (!value) return "";
  return String(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * De kop waaronder de burger-versie de kern vat.
 *
 * De burger-versie is in bulk gegenereerd en begint vrijwel altijd met
 * deze kop; de alinea eronder vat in één of twee zinnen samen wat de
 * motie wil bereiken. Die alinea is veel bruikbaarder als description
 * dan de OCR-tekst van het originele document, die bij veel moties met
 * rommel begint.
 */
const BURGER_KOP = "INHETKORT";

/**
 * De koppen die na "IN HET KORT" kunnen volgen.
 *
 * De burger-versie is in deze volgorde opgebouwd: "IN HET KORT",
 * "WAT DE MOTIE VRAAGT" en "VOOR BURGERS". Slaat het model de lege regel
 * tussen twee koppen over, dan zou de eerste alinea doorlopen tot de
 * bulletlijst. Daarom stopt de alinea ook bij zo'n kop.
 */
const BURGER_SECTIES = ["WATDEMOTIEVRAAGT", "VOORBURGERS"];

/**
 * De eerste alinea van de burger-versie.
 *
 * Dat is de tekst na de kop "IN HET KORT", tot de eerste lege regel.
 * Lege regels direct na de kop worden overgeslagen; de eerste echte
 * lege regel daarna sluit de alinea af. De alinea stopt ook bij de
 * volgende kop ("WAT DE MOTIE VRAAGT", "VOOR BURGERS"), voor het geval
 * dat daar een lege regel ontbreekt.
 *
 * Wordt de kop niet herkend, dan valt de functie terug op de eerste
 * alinea van de hele tekst. Dat komt bij een handvol moties voor, en
 * is beter dan niets: de burger-versie is in elk geval leesbaarder
 * dan de OCR-tekst.
 */
export function eersteBurgerAlinea(value) {
  const tekst = String(value == null ? "" : value);
  if (!tekst.trim()) return "";

  const regels = tekst.split(/\r?\n/);
  // De kop staat op een eigen regel. De opmaak verschilt per generatie,
  // dus we vergelijken alleen de letters: "IN HET KORT", "in het kort" en
  // "**IN HET KORT:**" worden allemaal herkend.
  const isKop = (regel) =>
    regel.replace(/[^a-z]/gi, "").toUpperCase() === BURGER_KOP;
  const kopIndex = regels.findIndex(isKop);
  const start = kopIndex === -1 ? 0 : kopIndex + 1;

  const alinea = [];
  for (let i = start; i < regels.length; i++) {
    const regel = regels[i].trim();
    if (!regel) {
      // De eerste lege regel na de tekst sluit de alinea af.
      if (alinea.length) break;
      continue;
    }
    // De volgende kop begint een nieuwe sectie, ook zonder lege regel.
    const letters = regel.replace(/[^a-z]/gi, "").toUpperCase();
    if (alinea.length && BURGER_SECTIES.includes(letters)) break;
    alinea.push(regel);
  }
  return alinea.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Kapt een tekst af op een woordgrens en zet er een afkappingsteken achter.
 *
 * Een kale `slice(0, 155)` breekt woorden doormidden. In een
 * meta-description levert dat woorden als "natuurreservaat dat ook recrea" op,
 * wat er onafgebroken uitziet. Op een woordgrens afkappen levert een
 * afgebroken maar leesbaar zinfragment op.
 *
 * De witruimte wordt ondertussen samengeperst tot spaties: een
 * description is één regel, en regeleindes uit het document of de
 * toelichting horen daar niet in.
 *
 * De lengte van het resultaat is nooit langer dan `max`, want het
 * afkappingsteken neemt één teken in.
 */
export function afkappenOpWoordgrens(value, max) {
  const schoon = String(value == null ? "" : value)
    .replace(/\s+/g, " ")
    .trim();
  if (!schoon) return "";
  if (schoon.length <= max) return schoon;

  // Eén teken ruimte voor het afkappingsteken.
  const stuk = schoon.slice(0, Math.max(1, max - 1));
  const spatie = stuk.lastIndexOf(" ");
  const basis = spatie > 0 ? stuk.slice(0, spatie) : stuk;
  return `${basis.replace(/[\s.,;:!?()\-]+$/, "")}…`;
}

/**
 * De description van een platformmotie.
 *
 * De server (platformMetadata hieronder) en de client
 * (app/src/pages/MotieDetail.tsx) moeten dezelfde string opleveren,
 * anders wisselt de description tussen het server-antwoord en de
 * Helmet-tag. Beide gebruiken daarom dezelfde opbouw en dezelfde
 * afkapregel.
 *
 * De vaste tekst aan het eind ("Motie in X. Bekijk details...") blijft
 * altijd staan; de korte samenvatting krijgt de ruimte die binnen
 * `max` overblijft. Zo verdwijnen bij een lange samenvatting de
 * oproepen tot actie niet uit de description.
 */
export function platformBeschrijving({
  korteSamenvatting,
  soort,
  gemeente,
  max = MAX_TEKEN_DESCRIPTION,
}) {
  const samenvatting = String(
    korteSamenvatting == null ? "" : korteSamenvatting,
  ).trim();
  const staart = `${soort} in ${
    gemeente || "Nederland"
  }. Bekijk details, stem en participeer in de lokale democratie.`;
  if (!samenvatting) return staart;

  // De samenvatting, het koppelteken en de vaste tekst moeten samen
  // binnen `max` tekens passen.
  const ruimte = max - staart.length - 3;
  if (ruimte <= 0) return staart;
  return `${afkappenOpWoordgrens(samenvatting, ruimte)} - ${staart}`;
}

/**
 * Kiest de bron van de description van een gemeentelijke motie.
 *
 * De volgorde is:
 *
 *   1. de toelichting, tenzij die woordelijk gelijk is aan de titel;
 *   2. anders de eerste alinea van de burger-versie, tenzij die
 *      woordelijk gelijk is aan de titel;
 *   3. anders de documenttekst;
 *   4. anders niets: de caller vult dan de algemene valbtekst in.
 *
 * Reden voor deze volgorde: bij ruim 51.000 moties is de toelichting
 * leeg, en begint de documenttekst met OCR-rommel. De burger-versie is
 * in gewone taal geschreven en dus de beste korte samenvatting.
 *
 * De teksten die hier binnenkomen zijn al HTML-vrij gemaakt (de server
 * doet dat met `stripHtml`, de client doet dat in de hook). Deze
 * functie doet daarom geen HTML-stripping meer; wel vergelijkt zij de
 * teksten met de titel, zodat een toelichting die de titel herhaalt
 * wordt overgeslagen.
 *
 * Let op: de client (app/src/lib/utils.ts) heeft een identieke kopie
 * van deze functie. De server en de client moeten dezelfde string
 * opleveren, anders wisselt de description tussen het server-antwoord
 * en de Helmet-tag.
 */
export function kiesBeschrijvingsbron({
  toelichting,
  titel,
  burgerVersie,
  documentTekst,
}) {
  const toelichtingTekst = String(toelichting == null ? "" : toelichting).trim();
  if (toelichtingTekst && !isZelfdeTekst(toelichtingTekst, titel)) {
    return toelichtingTekst;
  }

  const alinea = eersteBurgerAlinea(burgerVersie);
  if (alinea && !isZelfdeTekst(alinea, titel)) {
    return alinea;
  }

  return String(documentTekst == null ? "" : documentTekst);
}

/**
 * Zijn twee teksten dezelfde tekst?
 *
 * Sommige gemeenten (Meerssen, Ede) zetten de hele toezeggingstekst in
 * het label 'titel' én in de toelichting. De pagina toont de titel al in
 * de kop, dus dezelfde tekst nog een keer tonen is duplicatie. Deze
 * functie werkt hetzelfde als `isZelfdeTekst` in de client
 * (app/src/lib/utils.ts): HTML weg, witruimte samenpersen, casing
 * negeren. Interpunctie blijft staan.
 */
export function isZelfdeTekst(a, b) {
  const normaliseer = (waarde) =>
    stripHtml(waarde == null ? "" : String(waarde))
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  const eerste = normaliseer(a);
  const tweede = normaliseer(b);
  if (!eerste || !tweede) return false;
  return eerste === tweede;
}

// ---------------------------------------------------------------------------
// De index.html van de gebouwde app
// ---------------------------------------------------------------------------

const FALLBACK_TEMPLATE = `<!DOCTYPE html>
<html lang="nl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${brand.name}</title>
    <link rel="canonical" href="${SITE_URL}/" />
  </head>
  <body><div id="root"></div></body>
</html>`;

let templateCache = { mtimeMs: 0, html: "" };

/**
 * De gebouwde index.html, met cache op mtime. Het bestand wordt bij elke
 * deploy vervangen; de API hoeft dus niet herstart te worden om nieuwe
 * assets te serveren.
 */
export function loadTemplate() {
  const path = join(DIST_DIR, "index.html");
  try {
    const stat = statSync(path);
    if (stat.mtimeMs !== templateCache.mtimeMs) {
      templateCache = { mtimeMs: stat.mtimeMs, html: readFileSync(path, "utf8") };
    }
    return templateCache.html;
  } catch {
    return templateCache.html || FALLBACK_TEMPLATE;
  }
}

/**
 * Vervang of voeg een tag in de <head> in.
 * De Helmet-tags in de client dragen data-rh="true"; die attributen
 * nemen we mee, zodat Helmet de servertags later netjes kan bijwerken
 * in plaats van er een tweede set naast te zetten.
 */
function setTag(html, selector, attribute, value, { dataRh = true } = {}) {
  const attr = dataRh ? ' data-rh="true"' : "";
  const re = new RegExp(`<${selector}\\b[^>]*\\b${attribute}="[^"]*"[^>]*>`, "i");
  const replacement = `<${selector} ${attribute}="${escapeHtml(value)}"${attr}>`;
  if (re.test(html)) {
    return html.replace(re, replacement);
  }
  return html.replace(/<\/head>/i, `  ${replacement}\n  </head>`);
}

function setScriptJson(html, json) {
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i;
  const replacement = `<script type="application/ld+json" data-rh="true">${json}</script>`;
  if (re.test(html)) return html.replace(re, replacement);
  return html.replace(/<\/head>/i, `  ${replacement}\n  </head>`);
}

/**
 * Zet de head van de pagina: titel, description, canonical, Open Graph,
 * Twitter en JSON-LD.
 */
function applyHead(html, meta) {
  const image = meta.image || `${SITE_URL}/comotie-logo.png`;

  let out = html;
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title data-rh="true">${escapeHtml(meta.title)}</title>`);
  out = out.replace(
    /<meta[^>]*name="description"[^>]*>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*name="keywords"[^>]*>/i,
    `<meta name="keywords" content="${escapeHtml(meta.keywords || "")}" data-rh="true" />`,
  );
  out = out.replace(
    /<link[^>]*rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${escapeHtml(meta.url)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*property="og:title"[^>]*>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*property="og:description"[^>]*>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*property="og:image"[^>]*>/i,
    `<meta property="og:image" content="${escapeHtml(image)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*property="og:url"[^>]*>/i,
    `<meta property="og:url" content="${escapeHtml(meta.url)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*property="og:type"[^>]*>/i,
    `<meta property="og:type" content="${escapeHtml(meta.type || "article")}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*name="twitter:title"[^>]*>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*name="twitter:description"[^>]*>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" data-rh="true" />`,
  );
  out = out.replace(
    /<meta[^>]*name="twitter:image"[^>]*>/i,
    `<meta name="twitter:image" content="${escapeHtml(image)}" data-rh="true" />`,
  );
  out = setScriptJson(out, JSON.stringify(meta.structuredData, null, 2));
  return out;
}

/**
 * Zet de voorgerenderde body in #root. De React-app overschrijft dit
 * zodra de JavaScript geladen is.
 */
function applyBody(html, body) {
  return html.replace(
    /<div id="root">[\s\S]*?<\/div>/i,
    `<div id="root">${body}</div>`,
  );
}

// ---------------------------------------------------------------------------
// Datatoegang
// ---------------------------------------------------------------------------

/** De canonieke gemeentenaam, zonder "Gemeente "-voorvoegsel. */
function gemeenteNaam(slug, fallback) {
  const row = db.prepare("SELECT gemeente FROM gemeenten WHERE slug = ?").get(slug);
  if (!row) return fallback || slug;
  return String(row.gemeente || "").replace(/^gemeente\s+/i, "") || fallback || slug;
}

function getArchiefMotion(slug, notubizId) {
  return db
    .prepare(
      "SELECT * FROM gemeente_moties_zichtbaar WHERE gemeente_slug = ? AND notubiz_id = ?",
    )
    .get(slug, String(notubizId));
}

/**
 * Een platformmotie herkennen we aan de slug, maar ook aan het id.
 * De client doet hetzelfde: eerst de slug, dan de andere id-velden.
 */
function getPlatformMotion(identifier) {
  const id = String(identifier || "").trim();
  if (!id) return null;
  const row = db
    .prepare(
      `SELECT * FROM motions_zichtbaar
        WHERE slug = ? OR id = ? OR id = 'nb-' || ?
        LIMIT 1`,
    )
    .get(id, id, id);
  return row || null;
}

/**
 * De platformgegevens die bij een notubiz_id horen (de rij `nb-<id>` uit de
 * platformtabel), in dezelfde vorm als de client hook.
 */
function platformRow(notubizId) {
  const row = db
    .prepare("SELECT * FROM motions WHERE id = ?")
    .get(`nb-${notubizId}`);
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    short_description: row.short_description || "",
    full_description: row.full_description || "",
    simplified_description: row.simplified_description || "",
    category: row.category || "",
    policy_fields: row.policy_fields || "",
    video_url: row.video_url || "",
    video_type: row.video_type || null,
    council_member_name: row.council_member_name || "",
    party_name: row.party_name || "",
    participant_count: Number(row.participant_count) || 0,
    voting_enabled: Number(row.voting_enabled) || 0,
  };
}

/**
 * De motiegegevens in precies de vorm die de client hook teruggeeft.
 *
 * De client haalt dezelfde rij op via de API; met deze gegevens in de
 * query-cache hoeft de pagina na het laden van de JavaScript niet eerst
 * leeg te springen voordat de data binnen is.
 */
function archiefClientData(row) {
  const officieel = String(row.document_text || "").slice(0, MAX_TEKEN_OFFICIEEL);
  return {
    ...row,
    // De ruie kolom gaat mee in het object van de client hook, maar hier
    // afgekapt: anders staat de volledige tekst twee keer in de pagina.
    document_text: officieel,
    documentText: officieel,
    toelichting: stripHtml(String(row.toelichting || "")),
    documentTextStatus: row.document_text_status || null,
    simpleDescription: String(row.simple_description || ""),
    platform: platformRow(row.notubiz_id),
  };
}

/**
 * Zet de voorgerenderde gegevens klaar voor de client, zodat de eerste
 * render meteen de echte inhoud toont.
 */
function applySsrData(html, { key, data }) {
  const json = JSON.stringify({ key, data }).replace(/</g, "\\u003c");
  const script = `<script>window.__COMOTIE_SSR__=${json}</script>`;
  return html.replace(/<\/body>/i, `  ${script}\n  </body>`);
}

// ---------------------------------------------------------------------------
// Voorgerenderde motiepagina
// ---------------------------------------------------------------------------

const S = {
  page:
    "max-width: 780px; margin: 0 auto; padding: 28px 20px 72px; font-family: Inter, system-ui, -apple-system, sans-serif; color: #1c2b26; line-height: 1.7; font-size: 17px;",
  nav: "font-size: 15px; color: #2f6b4f; text-decoration: none; margin-bottom: 26px; display: inline-block;",
  h1: "font-size: 30px; line-height: 1.25; font-weight: 700; margin: 0 0 14px; letter-spacing: -0.01em;",
  meta: "font-size: 15px; color: #55706a; margin: 0 0 26px;",
  h2: "font-size: 19px; font-weight: 700; margin: 30px 0 10px; color: #1c2b26;",
  p: "margin: 0 0 14px;",
  pre: "white-space: pre-wrap; margin: 0; font-family: inherit; font-size: 16px; line-height: 1.7;",
  note:
    "margin-top: 40px; padding-top: 18px; border-top: 1px solid #dfe7e3; font-size: 14px; color: #6a7d78;",
  tag:
    "display: inline-block; background: #eef4f0; color: #2f6b4f; border-radius: 999px; padding: 3px 12px; font-size: 13px; margin-right: 8px;",
};

function paragraphs(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${S.p}">${escapeHtml(p)}</p>`)
    .join("\n");
}

/**
 * De voorgerenderde body van een archiefmotie.
 */
function renderArchiefBody({ row, naam, slug }) {
  const titel = row.title || "(zonder titel)";
  // Sommige gemeenten zetten de belofte zowel in de titel als in de
  // toelichting. De titel staat al in de kop; dezelfde tekst nog een
  // keer tonen is duplicatie. Dan blijft de toelichting-sectie weg.
  const toelichting = isZelfdeTekst(row.toelichting, titel)
    ? ""
    : stripHtml(row.toelichting);
  const burger = String(row.simple_description || "").trim();
  const officieel = String(row.document_text || "").trim();
  const officieelTekst =
    officieel.length > MAX_TEKEN_OFFICIEEL
      ? `${officieel.slice(0, MAX_TEKEN_OFFICIEEL)}\n\n[... tekst afgebroken, de volledige tekst staat op de site ...]`
      : officieel;

  const feiten = [
    row.motion_type,
    row.status,
    row.indiener,
    row.partij,
    row.nummer ? `nr. ${row.nummer}` : "",
    row.motion_datum || String(row.motion_date || "").slice(0, 10),
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  return `
<article style="${S.page}" data-ssr="gemeente-motie">
  <a href="/${escapeHtml(slug)}/moties" style="${S.nav}">← Alle moties van ${escapeHtml(naam)}</a>
  <h1 style="${S.h1}">${escapeHtml(titel)}</h1>
  <div style="${S.meta}">
    ${feiten.map((f) => `<span style="${S.tag}">${escapeHtml(f)}</span>`).join("\n    ")}
  </div>
  <p style="${S.meta}">Gemeente ${escapeHtml(naam)} · <a href="/${escapeHtml(slug)}/moties/${escapeHtml(row.notubiz_id)}" style="color:#2f6b4f;">permalink</a></p>
  ${toelichting ? `<h2 style="${S.h2}">Toelichting</h2>\n  ${paragraphs(toelichting)}` : ""}
  ${burger ? `<h2 style="${S.h2}">In het kort</h2>\n  ${paragraphs(burger)}` : ""}
  ${
    officieelTekst
      ? `<h2 style="${S.h2}">Officiële tekst</h2>\n  <div style="${S.pre}">${escapeHtml(officieelTekst)}</div>`
      : ""
  }
  <p style="${S.note}">Deze pagina is gegenereerd uit het gemeentelijke motie-archief van ${brand.name}. De volledige motie, de stemming en de discussie staan op de site.</p>
</article>`;
}

/**
 * De voorgerenderde body van een platformmotie.
 */
function renderPlatformBody({ row }) {
  const titel = row.title || "(zonder titel)";
  const kort = String(row.short_description || "").trim();
  const volledig = String(row.full_description || "").trim();
  const burger = String(row.simplified_description || "").trim();

  const feiten = [row.type, row.status, row.category, row.gemeente, row.author, row.party_name]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  return `
<article style="${S.page}" data-ssr="platform-motie">
  <a href="/moties" style="${S.nav}">← Alle moties</a>
  <h1 style="${S.h1}">${escapeHtml(titel)}</h1>
  <div style="${S.meta}">
    ${feiten.map((f) => `<span style="${S.tag}">${escapeHtml(f)}</span>`).join("\n    ")}
  </div>
  ${kort ? `<h2 style="${S.h2}">Toelichting</h2>\n  ${paragraphs(kort)}` : ""}
  ${burger ? `<h2 style="${S.h2}">In het kort</h2>\n  ${paragraphs(burger)}` : ""}
  ${volledig ? `<h2 style="${S.h2}">Volledige tekst</h2>\n  <div style="${S.pre}">${escapeHtml(volledig)}</div>` : ""}
  <p style="${S.note}">Deze pagina is gegenereerd uit het ${brand.name}-platform. De volledige motie, de stemming en de discussie staan op de site.</p>
</article>`;
}

// ---------------------------------------------------------------------------
// Metadata per motie
// ---------------------------------------------------------------------------

function archiefMetadata({ row, naam, slug }) {
  const url = `${SITE_URL}/${slug}/moties/${row.notubiz_id}`;
  const titel = `${row.title || "(zonder titel)"} | Moties ${naam}`;
  // De bron van de description: de toelichting, anders de eerste alinea
  // van de burger-versie, anders de documenttekst. Bij ruim 51.000 moties
  // is de toelichting leeg en begint de documenttekst met OCR-rommel;
  // de burger-versie is dan de enige leesbare samenvatting.
  //
  // De client (GemeenteMotieDetail.tsx) kiest op precies dezelfde manier
  // en kappt op dezelfde manier af. Dat is geen netheid maar een eis:
  // anders wisselt de description tussen het server-antwoord en de
  // Helmet-tag na de hydratatie.
  const bron = kiesBeschrijvingsbron({
    toelichting: stripHtml(row.toelichting),
    titel: row.title,
    burgerVersie: row.simple_description,
    documentTekst: row.document_text,
  });
  const description =
    afkappenOpWoordgrens(
      bron,
      MAX_TEKEN_DESCRIPTION,
    ) ||
    `Motie ${row.nummer || ""} van gemeente ${naam}. Bekijk de volledige tekst en stemming.`.trim();

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "GovernmentService",
    name: row.title || "(zonder titel)",
    description:
      afkappenOpWoordgrens(bron, MAX_TEKEN_STRUCTURED) ||
      `Motie van gemeente ${naam}`,
    url,
    provider: {
      "@type": "GovernmentOrganization",
      name: `Gemeente ${naam}`,
      url: `${SITE_URL}/${slug}/moties`,
    },
    ...(row.motion_date ? { datePublished: String(row.motion_date).slice(0, 10) } : {}),
  };

  return {
    title: titel,
    description,
    keywords: `${row.title || ""}, ${row.motion_type || "motie"}, ${naam}, ${row.beleidsveld || ""}, ${row.indiener || ""}, gemeenteraad, motie`.trim(),
    url,
    type: "article",
    structuredData: [structuredData, breadcrumb([{ name: brand.name, url: `${SITE_URL}/` }, { name: naam, url: `${SITE_URL}/${slug}/moties` }, { name: row.title || "Motie", url }])],
  };
}

function platformMetadata({ row }) {
  const url = `${SITE_URL}/motie/${row.slug}`;
  const soort = row.type === "burgerinitiatief" ? "Burgerinitiatief" : "Motie";
  const title = `${row.title || "(zonder titel)"} | ${soort} ${row.gemeente || ""} | ${SITE_NAME}`;
  // Dezelfde afkapregel als bij de archiefmoties: op een woordgrens
  // afkappen, met een afkappingsteken. De client (pages/MotieDetail.tsx)
  // gebruikt dezelfde hulpfunctie, zodat de description niet wisselt
  // tussen het server-antwoord en de Helmet-tag.
  const description = afkappenOpWoordgrens(
    platformBeschrijving({
      korteSamenvatting: row.short_description,
      soort,
      gemeente: row.gemeente,
    }),
    MAX_TEKEN_DESCRIPTION,
  );

  const structuredData = {
    "@context": "https://schema.org",
    "@type": row.type === "burgerinitiatief" ? "PetitionAction" : "GovernmentService",
    name: row.title || "(zonder titel)",
    description: afkappenOpWoordgrens(
      row.short_description || "",
      MAX_TEKEN_STRUCTURED,
    ),
    url,
    ...(row.created_at ? { dateCreated: row.created_at } : {}),
    ...(row.updated_at ? { dateModified: row.updated_at } : {}),
    provider: {
      "@type": "Organization",
      name: row.gemeente || SITE_NAME,
    },
    serviceType: soort,
  };

  return {
    title,
    description,
    keywords: `${row.category || ""}, ${row.gemeente || ""}, ${row.type || "motie"}, lokale democratie, participatie, stemmen`.trim(),
    url,
    type: "article",
    structuredData: [structuredData, breadcrumb([{ name: brand.name, url: `${SITE_URL}/` }, { name: "Moties", url: `${SITE_URL}/moties` }, { name: row.title || "Motie", url }])],
  };
}

function breadcrumb(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

// ---------------------------------------------------------------------------
// Sitemap
// ---------------------------------------------------------------------------

const SITEMAP_CACHE_TTL = 60 * 60 * 1000;
const sitemapCache = new Map();

function cached(key, produce) {
  const hit = sitemapCache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < SITEMAP_CACHE_TTL) return hit.value;
  const value = produce();
  sitemapCache.set(key, { at: now, value });
  return value;
}

function xmlEscape(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlset(entries) {
  const body = entries
    .map((e) => {
      const lastmod = e.lastmod
        ? `\n    <lastmod>${xmlEscape(String(e.lastmod).slice(0, 10))}</lastmod>`
        : "";
      return `  <url>\n    <loc>${xmlEscape(e.loc)}</loc>${lastmod}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function sitemapIndexXml(entries) {
  const body = entries
    .map((e) => `  <sitemap>\n    <loc>${xmlEscape(e.loc)}</loc>\n  </sitemap>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

/** De statische pagina's van de site. */
const STATISCHE_PAGINAS = [
  { loc: `${SITE_URL}/`, prio: "1.0" },
  { loc: `${SITE_URL}/moties`, prio: "0.9" },
  { loc: `${SITE_URL}/gemeenten`, prio: "0.9" },
  { loc: `${SITE_URL}/over-ons`, prio: "0.5" },
  { loc: `${SITE_URL}/contact`, prio: "0.5" },
  { loc: `${SITE_URL}/privacy`, prio: "0.3" },
  { loc: `${SITE_URL}/voorwaarden`, prio: "0.3" },
  { loc: `${SITE_URL}/veelgestelde-vragen`, prio: "0.4" },
];

function sitemapPaginas() {
  return cached("paginas", () => {
    const gemeenten = db
      .prepare("SELECT slug FROM gemeenten ORDER BY slug COLLATE NOCASE")
      .all();
    const entries = [...STATISCHE_PAGINAS];
    for (const g of gemeenten) {
      entries.push({ loc: `${SITE_URL}/${g.slug}/moties` });
    }
    return urlset(entries);
  });
}

function sitemapPlatformMoties() {
  return cached("platform", () => {
    const rows = db
      .prepare("SELECT slug, created_at, updated_at FROM motions_zichtbaar ORDER BY slug")
      .all();
    return urlset(
      rows.map((r) => ({
        loc: `${SITE_URL}/motie/${r.slug}`,
        lastmod: r.updated_at || r.created_at || "",
      })),
    );
  });
}

function sitemapGemeente(slug) {
  return cached(`gemeente:${slug}`, () => {
    const rows = db
      .prepare(
        `SELECT notubiz_id, motion_datum, motion_date
           FROM gemeente_moties_zichtbaar
          WHERE gemeente_slug = ?
          ORDER BY notubiz_id`,
      )
      .all(slug);
    return urlset(
      rows.map((r) => ({
        loc: `${SITE_URL}/${slug}/moties/${r.notubiz_id}`,
        lastmod: r.motion_datum || String(r.motion_date || "").slice(0, 10) || "",
      })),
    );
  });
}

function sitemapIndex() {
  return cached("index", () => {
    // Alleen gemeentes die ook moties hebben. De tabel `gemeenten` telt
    // 370 gemeentes, maar in het zichtbare archief staan er 250; de andere
    // zouden lege sitemaps opleveren.
    const gemeenten = db
      .prepare(
        "SELECT DISTINCT gemeente_slug AS slug FROM gemeente_moties_zichtbaar ORDER BY gemeente_slug COLLATE NOCASE",
      )
      .all();
    const entries = [
      { loc: `${SITE_URL}/sitemap-paginas.xml` },
      { loc: `${SITE_URL}/sitemap-moties.xml` },
      ...gemeenten.map((g) => ({ loc: `${SITE_URL}/sitemap-gemeente-${g.slug}.xml` })),
    ];
    return sitemapIndexXml(entries);
  });
}

// ---------------------------------------------------------------------------
// Request-afhandeling
// ---------------------------------------------------------------------------

function send(res, status, type, body, cacheSeconds = 0) {
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": `public, max-age=${cacheSeconds}`,
    "X-Robots-Tag": "index, follow",
  });
  res.end(body);
}

function sendXml(res, body) {
  send(res, 200, "application/xml; charset=utf-8", body, 3600);
}

/**
 * De 404-pagina: de SPA-kanttekening, zodat de client zijn eigen
 * "niet gevonden"-pagina toont.
 */
function sendNotFound(res) {
  const html = applyHead(loadTemplate(), {
    title: `Pagina niet gevonden | ${brand.name}`,
    description: `Deze pagina bestaat niet (meer) op ${brand.name}.`,
    url: `${SITE_URL}/`,
    type: "website",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Pagina niet gevonden",
      url: `${SITE_URL}/`,
    },
  });
  send(res, 404, "text/html; charset=utf-8", html, 0);
}

/**
 * Verwerk een SEO-route. Geeft true terug als de route afgehandeld is.
 */
export function handleSeoRequest(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;

  // Sitemap.
  if (pathname === "/sitemap.xml") {
    sendXml(res, sitemapIndex());
    return true;
  }
  if (pathname === "/sitemap-paginas.xml") {
    sendXml(res, sitemapPaginas());
    return true;
  }
  if (pathname === "/sitemap-moties.xml") {
    sendXml(res, sitemapPlatformMoties());
    return true;
  }
  const gemeenteSitemap = /^\/sitemap-gemeente-([a-z0-9-]+)\.xml$/.exec(pathname);
  if (gemeenteSitemap) {
    sendXml(res, sitemapGemeente(gemeenteSitemap[1]));
    return true;
  }

  // Platformmotie: /motie/:identifier
  const platform = /^\/motie\/([^/]+)$/.exec(pathname);
  if (platform) {
    const row = getPlatformMotion(decodeURIComponent(platform[1]));
    if (!row) {
      sendNotFound(res);
      return true;
    }
    const meta = platformMetadata({ row });
    const html = applyBody(applyHead(loadTemplate(), meta), renderPlatformBody({ row }));
    send(res, 200, "text/html; charset=utf-8", html, 600);
    return true;
  }

  // Archiefmotie: /:gemeente/moties/:notubizId
  //
  // De notubiz_id is meestal een getal, maar soms een string als
  // "ori-ibabs-gorinchem-<uuid>". Daarom geen cijfers-only patroon.
  const archief = /^\/([a-z0-9-]+)\/moties\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (archief) {
    const slug = archief[1];
    const row = getArchiefMotion(slug, archief[2]);
    if (!row) {
      sendNotFound(res);
      return true;
    }
    const naam = gemeenteNaam(slug, row.gemeente || slug);
    const meta = archiefMetadata({ row, naam, slug });
    const html = applyBody(
      applyHead(loadTemplate(), meta),
      renderArchiefBody({ row, naam, slug }),
    );
    const withData = applySsrData(html, {
      key: ["gemeente_motie", slug, String(row.notubiz_id)],
      data: archiefClientData(row),
    });
    send(res, 200, "text/html; charset=utf-8", withData, 600);
    return true;
  }

  return false;
}
