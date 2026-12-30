// Functies die eerst als Supabase-edge-functions draaiden en nu in de
// eigen API zitten, zodat ze niet meer naar de Supabase-tabel kijken.
//
// - simplify-motion-text: maakt een burger-vriendelijke versie van een
//   motietekst met een LLM en cachet het resultaat in de eigen database.
// - burgerinitiatief-pdf: levert het ondertekeningsformulier als HTML.
//
// De DAO-module (community-owned besluitvorming) heeft geen edge-function
// en staat daarom in een eigen bestand: api/src/dao.js, met de
// dao_*-rpc-endpoints die server.js doorgeeft aan de client.
//
// De HTML en de prompt gebruiken placeholders in plaats van template
// literals, zodat de code makkelijk te lezen blijft zonder escaping.

import { db } from "./db.js";
import { brand } from "./branding.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.5-flash";

const SIMPLIFY_PROMPT = [
  "Vertaal de volgende Nederlandse motie naar een burger-vriendelijke versie:",
  "",
  "TITEL: %TITLE%",
  "CATEGORIE: %CATEGORY%",
  "",
  "ORIGINELE TEKST:",
  "%TEXT%",
  "",
  "INSTRUCTIES:",
  "1. Gebruik eenvoudige, alledaagse Nederlandse woorden",
  "2. Leg politiek jargon uit in gewone taal",
  "3. Maak concrete wat abstract is",
  "4. Behoud de kernboodschap en belangrijke details",
  "5. Gebruik korte, duidelijke zinnen",
  "6. Voeg waar mogelijk concrete voorbeelden toe",
  "7. Leg uit wat de gevolgen zijn voor gewone burgers",
  "8. Behoud de structuur maar maak het toegankelijker",
  "",
  "Antwoord alleen met de vereenvoudigde Nederlandse tekst, geen uitleg of introductie.",
].join("\n");

const SYSTEM_PROMPT =
  "Je bent een Nederlandse taalexpert die politieke teksten vertaalt naar " +
  "begrijpelijke burgertaal. Antwoord altijd in het Nederlands.";

// Het lokale taalmodel: de bulkverwerking draait op een eigen machine, en
// hetzelfde model wordt hier gebruikt voor een individuele motie die de
// bezoeker zelf laat vereenvoudigen. Zonder COMOTIE_LLM_URL is deze route
// niet beschikbaar.
const LOKALE_LLM = (process.env.COMOTIE_LLM_URL || "").replace(/\/$/, "");
const LOKALE_LLM_MODEL = process.env.COMOTIE_LLM_MODEL || "qwen2.5:7b";

const ARCHIEF_PROMPT = [
  "Maak van deze Nederlandse motie een burger-vriendelijke versie.",
  "",
  "TITEL: %TITLE%",
  "TYPE: %TYPE%",
  "",
  "TEKST:",
  "%TEXT%",
  "",
  "Geef je antwoord in deze vorm, zonder andere uitleg:",
  "",
  "IN HET KORT",
  "Maximaal twee zinnen waarin staat wat de motie wil bereiken.",
  "",
  "WAT DE MOTIE VRAAGT",
  "Maximaal drie bullet points met de concrete verzoeken, in gewone taal.",
  "",
  "VOOR BURGERS",
  "Eén zin over wat dit in de praktijk betekent.",
  "",
  "Gebruik eenvoudige woorden, leg jargon uit en verzin niets.",
].join("\n");

function fill(template, values) {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.split("%" + key + "%").join(value == null ? "" : String(value));
  }
  return out;
}

function nlDate(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam" });
}

function nlTime(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("nl-NL", { timeZone: "Europe/Amsterdam" });
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Burger-vriendelijke versie van een motie uit het gemeentelijke archief.
 *
 * Anders dan bij platformmoties wordt het resultaat in de tabel
 * `gemeente_moties` opgeslagen, in de kolom `simple_description`. Zo blijft
 * het ook beschikbaar als de bulkverwerking er later doorheen loopt.
 */
export async function handleSimplifyGemeenteMotie(body) {
  const notubizId = body && body.notubizId;
  const gemeenteSlug = body && body.gemeenteSlug;
  if (!notubizId || !gemeenteSlug) {
    return {
      status: 400,
      json: { error: "Motie-ID en gemeente zijn verplicht" },
    };
  }

  const motie = db
    .prepare(
      "SELECT notubiz_id, gemeente_slug, title, motion_type, document_text, toelichting, simple_description, simple_status FROM gemeente_moties WHERE notubiz_id = ? AND gemeente_slug = ?"
    )
    .get(String(notubizId), String(gemeenteSlug));

  if (!motie) {
    return { status: 404, json: { error: "Motie niet gevonden" } };
  }

  if (motie.simple_description) {
    return {
      status: 200,
      json: { simplifiedText: motie.simple_description, cached: true },
    };
  }

  const bron = (motie.document_text || motie.toelichting || "").trim();
  if (!bron) {
    return {
      status: 400,
      json: { error: "Er is nog geen tekst van deze motie beschikbaar" },
    };
  }

  const prompt = fill(ARCHIEF_PROMPT, {
    TITLE: motie.title || "",
    TYPE: motie.motion_type || "Motie",
    TEXT: bron.slice(0, 4000),
  });

  try {
    if (!LOKALE_LLM) {
      return {
        status: 503,
        json: { error: "Het taalmodel is niet geconfigureerd (COMOTIE_LLM_URL)" },
      };
    }
    const res = await fetch(`${LOKALE_LLM}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: LOKALE_LLM_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        stream: false,
        options: { temperature: 0.2, num_predict: 220 },
      }),
    });
    if (!res.ok) {
      return {
        status: 502,
        json: { error: `Het model gaf een fout terug (${res.status})` },
      };
    }
    const data = await res.json();
    const text = String((data.message && data.message.content) || "").trim();
    if (text.length < 40) {
      return {
        status: 502,
        json: { error: "Het model gaf een te korte tekst terug" },
      };
    }

    db.prepare(
      "UPDATE gemeente_moties SET simple_description = ?, simple_status = 'ok' WHERE notubiz_id = ? AND gemeente_slug = ?"
    ).run(text, String(notubizId), String(gemeenteSlug));

    return { status: 200, json: { simplifiedText: text, cached: false } };
  } catch (err) {
    return {
      status: 502,
      json: { error: `Het model was niet bereikbaar: ${err.message}` },
    };
  }
}

/**
 * Burger-vriendelijke versie van een motietekst.
 * Geeft { status, json } terug.
 */
export async function handleSimplifyMotion(body) {
  const motionId = body && body.motionId;
  const fullDescription = body && body.fullDescription;
  if (!motionId || !fullDescription) {
    return {
      status: 400,
      json: { error: "Motie ID en beschrijving zijn verplicht" },
    };
  }

  // Cached versie?
  const cached = db
    .prepare("SELECT simplified_description FROM motions WHERE id = ?")
    .get(motionId);
  if (cached && cached.simplified_description) {
    return {
      status: 200,
      json: { simplifiedText: cached.simplified_description, cached: true },
    };
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      status: 500,
      json: { error: "Geen LLM-sleutel geconfigureerd" },
    };
  }

  const prompt = fill(SIMPLIFY_PROMPT, {
    TITLE: (body && body.title) || "",
    CATEGORY: (body && body.category) || "",
    TEXT: fullDescription,
  });

  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.COMOTIE_LLM_MODEL || DEFAULT_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        max_tokens: 2000,
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[comotie-api] LLM-fout:", errText.slice(0, 300));
      return {
        status: 500,
        json: { error: "Fout bij het genereren van vereenvoudigde tekst" },
      };
    }

    const data = await res.json();
    const simplifiedText =
      data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : "";

    if (!simplifiedText) {
      return {
        status: 500,
        json: { error: "Fout bij het genereren van vereenvoudigde tekst" },
      };
    }

    db.prepare(
      "UPDATE motions SET simplified_description = ? WHERE id = ?",
    ).run(simplifiedText, motionId);

    return { status: 200, json: { simplifiedText, cached: false } };
  } catch (err) {
    console.error("[comotie-api] simplify mislukt:", err);
    return {
      status: 500,
      json: { error: "Er is een onverwachte fout opgetreden" },
    };
  }
}

const PDF_TEMPLATE = [
  "<!DOCTYPE html>",
  '<html lang="nl">',
  "<head>",
  '<meta charset="UTF-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
  "<title>Burgerinitiatief Handtekeningenformulier</title>",
  "<style>",
  "body { font-family: Arial, sans-serif; line-height: 1.6; margin: 0; padding: 20px; color: #333; }",
  ".header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #007bff; padding-bottom: 20px; }",
  ".logo { font-size: 24px; font-weight: bold; color: #007bff; margin-bottom: 10px; }",
  ".motion-content { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 30px; }",
  ".signature-section { border: 2px solid #007bff; padding: 20px; border-radius: 8px; margin-top: 30px; }",
  ".signature-line { border-bottom: 1px solid #333; height: 50px; margin: 10px 0; }",
  ".signature-label { font-weight: bold; margin-bottom: 5px; }",
  ".instructions { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin-bottom: 20px; }",
  ".footer { margin-top: 40px; font-size: 12px; color: #666; text-align: center; }",
  "@media print { body { margin: 0; } .no-print { display: none; } }",
  "</style>",
  "</head>",
  "<body>",
  '<div class="header">',
  `<div class="logo">${brand.name} - Burgerinitiatief</div>`,
  "<h1>Handtekeningenformulier</h1>",
  "<p><strong>Gemeente:</strong> %GEMEENTE%</p>",
  "<p><strong>Datum:</strong> %DATUM%</p>",
  "</div>",
  '<div class="instructions">',
  "<h3>Instructies voor ondertekening</h3>",
  "<ol>",
  "<li><strong>Print dit formulier uit</strong> op papier</li>",
  "<li><strong>Onderteken met pen</strong> in het daarvoor bestemde vak</li>",
  "<li><strong>Vul uw gegevens compleet in</strong></li>",
  "<li><strong>Stuur het ondertekende formulier op</strong> naar onderstaand adres van de initiatiefnemer</li>",
  "</ol>",
  "<p><strong>Belangrijk:</strong> Alleen fysiek ondertekende formulieren zijn geldig voor officiele indiening bij de gemeente.</p>",
  "<p><strong>Privacy:</strong> Ga zorgvuldig om met de adresgegevens van de initiatiefnemer. Gebruik deze uitsluitend voor het opsturen van dit formulier.</p>",
  "</div>",
  '<div class="motion-content">',
  "<h3>Opsturen naar (Initiatiefnemer adres):</h3>",
  '<div style="background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #2196f3;">',
  '<p style="margin: 0; font-size: 16px; font-weight: bold;">',
  "%INITIATIEFNEMER%<br>",
  "%ADRES%<br>",
  "%POSTCODE%",
  "</p>",
  "</div>",
  "</div>",
  '<div class="motion-content">',
  "<h2>%TITEL%</h2>",
  "<p><strong>Initiatiefnemer:</strong> %AUTEUR%</p>",
  "<p><strong>Datum ingediend:</strong> %INGEDIEND%</p>",
  "<h3>Beschrijving van het burgerinitiatief:</h3>",
  '<div style="white-space: pre-wrap; margin: 15px 0;">',
  "%BESCHRIJVING%",
  "</div>",
  "</div>",
  '<div class="signature-section">',
  "<h3>Handtekening en Persoonsgegevens</h3>",
  "<p>Door mijn handtekening hieronder steun ik dit burgerinitiatief en ga ik akkoord met voorlegging aan de gemeente %GEMEENTE%.</p>",
  '<div style="margin: 20px 0;">',
  '<div class="signature-label">Handtekening:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0;">',
  "<div>",
  '<div class="signature-label">Voornaam:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  "<div>",
  '<div class="signature-label">Achternaam:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  "</div>",
  '<div style="margin: 20px 0;">',
  '<div class="signature-label">Adres (straat + huisnummer):</div>',
  '<div class="signature-line"></div>',
  "</div>",
  '<div style="display: grid; grid-template-columns: 1fr 2fr; gap: 20px; margin: 20px 0;">',
  "<div>",
  '<div class="signature-label">Postcode:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  "<div>",
  '<div class="signature-label">Woonplaats:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  "</div>",
  '<div style="margin: 20px 0;">',
  '<div class="signature-label">Geboortedatum:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  '<div style="margin: 20px 0;">',
  '<div class="signature-label">Datum ondertekening:</div>',
  '<div class="signature-line"></div>',
  "</div>",
  "</div>",
  '<div class="footer">',
  `<p>Dit formulier is gegenereerd via het ${brand.name} platform op %DATUM% om %TIJD%</p>`,
  "<p>Burgerinitiatief ID: %ID%</p>",
  "<p><strong>Digitale handtekeningen verzameld:</strong> %SIGNATURES% van %REQUIRED% minimum</p>",
  "</div>",
  '<script class="no-print">',
  "window.onload = function() { setTimeout(function() { window.print(); }, 500); };",
  "</script>",
  "</body>",
  "</html>",
].join("\n");

/**
 * Ondertekeningsformulier voor een burgerinitiatief.
 * Geeft { status, json } of { status, html } terug.
 */
export function handleBurgerinitiatiefPdf(body) {
  const motionId = body && body.motionId;
  if (!motionId) {
    return { status: 400, json: { error: "Motion ID is required" } };
  }

  const motion = db
    .prepare(
      "SELECT * FROM motions WHERE id = ? AND type = 'burgerinitiatief'",
    )
    .get(motionId);
  if (!motion) {
    return { status: 404, json: { error: "Burgerinitiatief not found" } };
  }

  const signatures = db
    .prepare("SELECT id FROM motion_signatures WHERE motion_id = ?")
    .all(motionId);
  const signatureCount = signatures.length;
  const requiredSignatures = motion.required_signatures || 250;

  if (signatureCount < requiredSignatures) {
    return {
      status: 400,
      json: {
        error:
          "Minimum handtekeningen (" +
          requiredSignatures +
          ") nog niet bereikt. Huidige stand: " +
          signatureCount,
      },
    };
  }

  const profile = motion.author
    ? db.prepare("SELECT * FROM profiles WHERE id = ?").get(motion.author)
    : null;

  const html = fill(PDF_TEMPLATE, {
    GEMEENTE: escapeHtml(motion.gemeente || ""),
    DATUM: nlDate(),
    TIJD: nlTime(),
    INITIATIEFNEMER: escapeHtml(
      (profile && (profile.full_name || profile.display_name)) || motion.author || "",
    ),
    ADRES: escapeHtml(
      (profile && (profile.street_address || profile.address)) || "[Adres niet beschikbaar]",
    ),
    POSTCODE: escapeHtml((profile && profile.postal_code) || ""),
    TITEL: escapeHtml(motion.title || ""),
    AUTEUR: escapeHtml(motion.author || ""),
    INGEDIEND: nlDate(motion.created_at),
    BESCHRIJVING: escapeHtml(motion.full_description || ""),
    ID: escapeHtml(motion.id || ""),
    SIGNATURES: String(signatureCount),
    REQUIRED: String(requiredSignatures),
  });

  return { status: 200, html };
}
