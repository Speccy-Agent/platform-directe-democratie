// Teksten voor de uitgaande mail van het platform.
//
// De inhoud staat hier apart van de SMTP-client, zodat de formulering
// op één plek staat en de API-code niet vol loopt met HTML.
//
// De opmaak volgt ontwerp "04 - poldergroen" van de site:
//  - petrol als accent (#12606E) en dieper petrol voor de voet (#0B3D47);
//  - papier als buitenvlak (#F6F9F8), wit voor de kaart, groen als steun;
//  - het woordmerk als afbeelding.
//
// Mailclients luisteren niet naar CSS-klassen, dus alle stijlen staan
// inline en de opmaak is tabellen. Outlook heeft geen WebP-ondersteuning,
// daarom hangt het logo aan de PNG die ook in de site staat.

import { mailConfig } from "./mail.js";
import { brand } from "./branding.js";

// Kleuren uit de stijl van de site.
const KLEUR = {
  donker: "#0B3D47", // --donker
  accent: "#12606E", // --petrol
  accentHover: "#0D4C58", // --petrol2
  tekst: "#0E1F22", // --ink
  ink2: "#41585C", // --ink2
  zacht: "#F6F9F8", // --paper
  rand: "#D2E2DD", // --rule
  muted: "#556C71", // --ink3
  voetTekst: "#C9DCD8", // lichte steunkleur op donker petrol
  surface2: "#E3EEEA", // --surface2
};

// Het witte woordmerk, voor op de blauwe kop. Staat ook in de site.
const LOGO_WIT = "/lovable-uploads/774470bf-88f7-47a5-9563-8693ec041c86.png";

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * De buitenkant van elke mail: kop met logo, inhoud, voet.
 *
 * Alles is een tabel met inline stijlen, want dat is de enige opmaak die
 * Outlook, Gmail en Apple Mail alle drie correct tonen.
 */
function shell({ title, preheader, bodyHtml, action, settingsUrl }) {
  const cfg = mailConfig();
  const logoUrl = `${cfg.publicUrl}${LOGO_WIT}`;

  return `<!doctype html>
<html lang="nl" xmlns="v" xmlns:o="urn:schemas-microsoft-com:office:office">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:${KLEUR.zacht};font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${KLEUR.zacht};padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ${KLEUR.rand};">

            <!-- kop met het woordmerk -->
            <tr>
              <td style="background:${KLEUR.accent};padding:26px 32px;">
                <img src="${escapeHtml(logoUrl)}" width="150" height="45" alt="${brand.name}" style="display:block;width:150px;height:auto;border:0;outline:none;text-decoration:none;">
              </td>
            </tr>

            <!-- inhoud -->
            <tr>
              <td style="padding:32px;color:${KLEUR.tekst};font-size:16px;line-height:1.65;">
                <h1 style="margin:0 0 18px;font-family:Outfit,Inter,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:21px;line-height:1.35;font-weight:700;color:${KLEUR.tekst};">${escapeHtml(title)}</h1>
                ${bodyHtml}
                ${
                  action
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;">
                         <tr>
                           <td align="center" bgcolor="${KLEUR.accent}" style="border-radius:999px;">
                             <a href="${escapeHtml(action.url)}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(action.label)}</a>
                           </td>
                         </tr>
                       </table>
                       <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${KLEUR.muted};word-break:break-all;">
                         Werkt de knop niet? Kopieer dan deze link:<br>
                         <a href="${escapeHtml(action.url)}" style="color:${KLEUR.accent};text-decoration:underline;">${escapeHtml(action.url)}</a>
                       </p>`
                    : ""
                }
              </td>
            </tr>

            <!-- voet -->
            <tr>
              <td style="background:${KLEUR.donker};padding:24px 32px;">
                <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${KLEUR.voetTekst};">
                  Je ontvangt deze mail omdat je een account hebt bij ${brand.name}.<br>
                  Dit is een geautomatiseerd bericht, je hoeft niet te antwoorden.
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:${KLEUR.voetTekst};">
                  <a href="${cfg.publicUrl}/privacy-voorwaarden" style="color:${KLEUR.voetTekst};text-decoration:underline;">Privacy en voorwaarden</a>
                  &nbsp;&middot;&nbsp;
                  <a href="${cfg.publicUrl}/help-ondersteuning" style="color:${KLEUR.voetTekst};text-decoration:underline;">Help en ondersteuning</a>
                </p>
                ${
                  settingsUrl
                    ? `<p style="margin:12px 0 0;font-size:13px;line-height:1.6;color:${KLEUR.voetTekst};">
                  Wil je deze mail niet ontvangen? <a href="${escapeHtml(settingsUrl)}" style="color:${KLEUR.voetTekst};text-decoration:underline;">Klik dan hier</a> en pas je meldingen aan in je profiel.
                </p>`
                    : ""
                }
              </td>
            </tr>
          </table>

          <p style="max-width:560px;margin:16px 0 0;font-size:12px;line-height:1.6;color:${KLEUR.muted};text-align:center;">
            &copy; ${new Date().getFullYear()} ${brand.name}. Gemaakt voor democratische participatie in Nederland.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/** Mail na het aanmaken van een account. */
export function welcomeMail({ email, username, gemeente }) {
  const cfg = mailConfig();
  const url = `${cfg.publicUrl}/profiel`;
  const subject = `Welkom bij ${brand.name}`;
  const text = [
    `Hoi${username ? ` ${username}` : ""},`,
    "",
    `Je account bij ${brand.name} staat klaar. Je kunt meteen inloggen, meelezen en volgen.`,
    "",
    "Om een burgermotie in te dienen moet je e-mailadres bevestigd zijn. Je krijgt daarvoor een aparte bevestigingsmail.",
    "",
    `Je profiel: ${url}`,
    gemeente ? `Gemeente: ${gemeente}` : "",
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ]
    .filter(Boolean)
    .join("\n");

  const body = `
                <p style="margin:0 0 16px;">Hoi${username ? ` <strong>${escapeHtml(username)}</strong>` : ""},</p>
                <p style="margin:0 0 16px;">Je account bij ${brand.name} staat klaar. Je kunt meteen inloggen, meelezen en volgen.</p>
                <p style="margin:0 0 16px;">Om een <strong>burgermotie</strong> in te dienen moet je e-mailadres bevestigd zijn. Je krijgt daarvoor een aparte bevestigingsmail.</p>
                ${
                  gemeente
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                         <tr>
                           <td style="padding:12px 16px;font-size:15px;line-height:1.5;color:${KLEUR.donker};">
                             <strong>Gemeente:</strong> ${escapeHtml(gemeente)}
                           </td>
                         </tr>
                       </table>`
                    : ""
                }
                <p style="margin:0;">Als je het adres <strong>${escapeHtml(email)}</strong> niet herkent, neem dan contact op met een beheerder.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: `Welkom bij ${brand.name}`,
      preheader: "Je account staat klaar. Je kunt meteen inloggen en meelezen.",
      bodyHtml: body,
      action: { url, label: "Bekijk je profiel" },
    }),
  };
}

/**
 * Mail om het e-mailadres van een account te bevestigen.
 *
 * De link is 24 uur geldig. Het account is meteen bruikbaar; alleen het
 * indienen van een burgermotie wacht op de bevestiging.
 */
export function emailConfirmationMail({ email, username, token, url }) {
  const cfg = mailConfig();
  const params = new URLSearchParams();
  params.set("token", token);
  const bevestigUrl = url || `${cfg.publicUrl}/email-bevestigen?${params.toString()}`;
  const subject = `Bevestig je e-mailadres · ${brand.name}`;
  const text = [
    `Hoi${username ? ` ${username}` : ""},`,
    "",
    `Je account bij ${brand.name} staat klaar. Je kunt meteen inloggen, meelezen en volgen.`,
    "",
    "Om een burgermotie in te dienen moet je e-mailadres bevestigd zijn. Dat doe je met deze link:",
    "",
    bevestigUrl,
    "",
    `De link is 24 uur geldig. Lukt het niet? Open dan je profiel in ${brand.name} en vraag een nieuwe bevestigingsmail aan.`,
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ].join("\n");

  const body = `
                <p style="margin:0 0 16px;">Hoi${username ? ` <strong>${escapeHtml(username)}</strong>` : ""},</p>
                <p style="margin:0 0 16px;">Je account bij ${brand.name} staat klaar. Je kunt meteen inloggen, meelezen en volgen.</p>
                <p style="margin:0 0 16px;">Om een <strong>burgermotie</strong> in te dienen moet je e-mailadres bevestigd zijn. Dat doe je met de knop hieronder.</p>
                <p style="margin:0 0 16px;">Lukt het niet? Open dan je profiel in ${brand.name} en vraag een nieuwe bevestigingsmail aan.</p>
                <p style="margin:0;">Als je het adres <strong>${escapeHtml(email)}</strong> niet herkent, neem dan contact op met een beheerder.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: "Bevestig je e-mailadres",
      preheader: "Eén klik en je kunt burgermoties indienen.",
      bodyHtml: body,
      action: { url: bevestigUrl, label: "Bevestig mijn e-mailadres" },
    }),
  };
}

/** Mail met een resetlink voor een vergeten wachtwoord. */
export function passwordResetMail({ email, token, ttlHours = 1 }) {
  const cfg = mailConfig();
  const params = new URLSearchParams();
  params.set("token", token);
  const url = `${cfg.publicUrl}/wachtwoord-reset?${params.toString()}`;
  const subject = `Reset je ${brand.name}-wachtwoord`;
  const uren = `${ttlHours} uur`;
  const text = [
    "Hoi,",
    "",
    `Iemand heeft een nieuw wachtwoord aangevraagd voor je ${brand.name}-account.`,
    "Gebruik de link hieronder om zelf een nieuw wachtwoord te kiezen.",
    "",
    url,
    "",
    `Deze link is geldig voor ${uren} en kan maar één keer gebruikt worden.`,
    "Wil je dit niet? Dan hoef je niets te doen, je wachtwoord blijft hetzelfde.",
  ].join("\n");

  const body = `
                <p style="margin:0 0 16px;">Iemand heeft een nieuw wachtwoord aangevraagd voor je ${brand.name}-account.</p>
                <p style="margin:0 0 16px;">Gebruik de knop hieronder om zelf een nieuw wachtwoord te kiezen. De link is geldig voor <strong>${uren}</strong> en kan maar één keer gebruikt worden.</p>
                <p style="margin:0;">Wil je dit niet? Dan hoef je niets te doen, je wachtwoord blijft hetzelfde.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: `Reset je ${brand.name}-wachtwoord`,
      preheader: `Kies zelf een nieuw wachtwoord. De link is ${uren} geldig.`,
      bodyHtml: body,
      action: { url, label: "Kies een nieuw wachtwoord" },
    }),
  };
}

/**
 * Mail nadat de gebruiker zijn eigen wachtwoord heeft gewijzigd.
 *
 * Gaat pas ná de wijziging op de echte route, niet via de openbare
 * wachtwoord-reset. Het resetpad heeft een eigen bevestiging.
 */
export function passwordChangedMail({ email, username, via = "zelf" }) {
  const cfg = mailConfig();
  const url = `${cfg.publicUrl}/profiel`;
  // Twee situaties: de gebruiker wijzigt zelf zijn wachtwoord, of een
  // beheerder zet het opnieuw in. De tweede is zeldzaam, maar dan moet
  // de gebruiker het wel te weten.
  const doorBeheerder = via === "beheerder";
  const subject = doorBeheerder
    ? `Je ${brand.name}-wachtwoord is opnieuw ingesteld`
    : `Je ${brand.name}-wachtwoord is gewijzigd`;
  const intro = doorBeheerder
    ? `Een beheerder heeft je ${brand.name}-wachtwoord opnieuw ingesteld.`
    : `Je wachtwoord voor ${brand.name} is zojuist gewijzigd.`;
  const waarschuwing = doorBeheerder
    ? "Was dit niet de bedoeling? Neem dan direct contact op met een beheerder. Dan kijken we ernaar."
    : "Als jij dit niet was, neem dan direct contact op met een beheerder. Dan kijken we ernaar.";
  const text = [
    `Hoi${username ? ` ${username}` : ""},`,
    "",
    intro,
    "",
    waarschuwing,
    "",
    `Je profiel: ${url}`,
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ].join("\n");

  const body = `
                <p style="margin:0 0 16px;">Hoi${username ? ` <strong>${escapeHtml(username)}</strong>` : ""},</p>
                <p style="margin:0 0 16px;">${intro}</p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:15px;line-height:1.5;color:${KLEUR.donker};">
                      <strong>Was jij dit niet?</strong> ${waarschuwing}
                    </td>
                  </tr>
                </table>
                <p style="margin:0;">Alle andere apparaten waar je was ingelogd, zijn uitgelogd.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: "Je wachtwoord is gewijzigd",
      preheader: `Je wachtwoord voor ${brand.name} is zojuist gewijzigd.`,
      bodyHtml: body,
      action: { url, label: "Bekijk je profiel" },
    }),
  };
}

/**
 * Mail naar een gebruiker die een beheerder heeft aangemaakt.
 *
 * Het wachtwoord staat niet in de mail. De gebruiker kiest het zelf via
 * de link; dat is veiliger dan een wachtwoord over een mailkanaal.
 */
export function accountCreatedMail({ email, username, gemeente, roleLabel, token }) {
  const cfg = mailConfig();
  const params = new URLSearchParams();
  params.set("token", token);
  const url = `${cfg.publicUrl}/wachtwoord-reset?${params.toString()}`;
  const subject = `Je ${brand.name}-account is aangemaakt`;
  const text = [
    `Hoi${username ? ` ${username}` : ""},`,
    "",
    `Er is een ${brand.name}-account voor je aangemaakt.`,
    "",
    "Kies zelf een wachtwoord met de link hieronder. De link is geldig voor 24 uur en kan maar één keer gebruikt worden.",
    "",
    url,
    "",
    gemeente ? `Gemeente: ${gemeente}` : "",
    roleLabel ? `Accounttype: ${roleLabel}` : "",
    "",
    "Heb je dit account niet aangevraagd? Neem dan contact op met een beheerder.",
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ]
    .filter(Boolean)
    .join("\n");

  const body = `
                <p style="margin:0 0 16px;">Hoi${username ? ` <strong>${escapeHtml(username)}</strong>` : ""},</p>
                <p style="margin:0 0 16px;">Er is een ${brand.name}-account voor je aangemaakt. Kies zelf een wachtwoord met de knop hieronder.</p>
                ${
                  gemeente || roleLabel
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                         <tr>
                           <td style="padding:12px 16px;font-size:15px;line-height:1.6;color:${KLEUR.donker};">
                             ${gemeente ? `<strong>Gemeente:</strong> ${escapeHtml(gemeente)}<br>` : ""}
                             ${roleLabel ? `<strong>Accounttype:</strong> ${escapeHtml(roleLabel)}` : ""}
                           </td>
                         </tr>
                       </table>`
                    : ""
                }
                <p style="margin:0 0 16px;">De link is geldig voor <strong>24 uur</strong> en kan maar één keer gebruikt worden.</p>
                <p style="margin:0;">Heb je dit account niet aangevraagd? Neem dan contact op met een beheerder.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: "Je account is aangemaakt",
      preheader: "Kies zelf een wachtwoord en je kunt beginnen.",
      bodyHtml: body,
      action: { url, label: "Kies je wachtwoord" },
    }),
  };
}

/**
 * Mail over een motie: een reactie, een stem, een statuswijziging of een
 * deadline-herinnering.
 *
 * De voorkeuren van de gebruiker bepalen of deze mail er komt. De
 * melding zelf staat altijd in het meldingenoverzicht in de app.
 */
export function motionNotificationMail({
  email,
  username,
  title,
  message,
  motionUrl,
  kind = "melding",
  actionLabel = "Bekijk de motie",
}) {
  const cfg = mailConfig();
  const url = motionUrl || `${cfg.publicUrl}/moties`;
  const subject = `${title} · ${brand.name}`;
  const text = [
    `Hoi${username ? ` ${username}` : ""},`,
    "",
    title,
    "",
    message,
    "",
    url,
    "",
    "Je ontvangt deze mail omdat je die voorkeuren hebt aangezet.",
    `Meldingen aanpassen: ${cfg.publicUrl}/profiel#notificaties`,
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ].join("\n");

  const body = `
                <p style="margin:0 0 16px;">Hoi${username ? ` <strong>${escapeHtml(username)}</strong>` : ""},</p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:15px;line-height:1.6;color:${KLEUR.donker};">
                      <strong>${escapeHtml(title)}</strong>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 16px;">${escapeHtml(message)}</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title,
      preheader: message,
      bodyHtml: body,
      action: { url, label: actionLabel },
      settingsUrl: `${cfg.publicUrl}/profiel#notificaties`,
    }),
  };
}

/**
 * De twee-wekelijkse selectie voor de eigen gemeente.
 *
 * Hooguit drie moties: eerst de moties die bijna sluiten, daarna de
 * meest recente. De moties staan als korte kaarten in de mail, met de
 * status, de raadsstemming en of de ontvanger al gestemd heeft.
 */
export function weeklyDigestMail({ email, username, gemeente, items = [], url }) {
  const cfg = mailConfig();
  const doel = url || `${cfg.publicUrl}/`;
  const subject = `Wat er speelt in ${gemeente} · ${brand.name}`;
  const kop = `Hoi${username ? ` ${username}` : ""},`;

  const tekstItems = items.map((item) => {
    const regels = [`${item.label}: ${item.title}`];
    if (item.meta) regels.push(item.meta);
    regels.push(item.url);
    return regels.join("\n");
  });

  const text = [
    kop,
    "",
    `Dit speelt er deze week in ${gemeente}.`,
    "",
    tekstItems.join("\n\n"),
    "",
    "Bekijk alle moties en stem mee:",
    doel,
    "",
    "Je ontvangt deze mail omdat je in je profiel nieuwe moties voor je gemeente aan hebt staan.",
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ].join("\n");

  const kaarten = items
    .map(
      (item) => `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:14px 16px;">
                      <p style="margin:0 0 4px;font-size:11px;line-height:1.4;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${KLEUR.accent};">${escapeHtml(item.label)}</p>
                      <p style="margin:0 0 6px;font-size:16px;line-height:1.4;font-weight:700;color:${KLEUR.tekst};">
                        <a href="${escapeHtml(item.url)}" style="color:${KLEUR.tekst};text-decoration:none;">${escapeHtml(item.title)}</a>
                      </p>
                      <p style="margin:0;font-size:13px;line-height:1.6;color:${KLEUR.ink2 || KLEUR.muted};">${escapeHtml(item.meta || "")}</p>
                    </td>
                  </tr>
                </table>`,
    )
    .join("");

  const body = `
                <p style="margin:0 0 16px;">${escapeHtml(kop)}</p>
                <p style="margin:0 0 18px;">Dit speelt er deze week in <strong>${escapeHtml(gemeente)}</strong>.</p>
                ${kaarten}
                <p style="margin:0;">Bekijk alle moties en stem mee in je gemeente.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: `Wat er speelt in ${gemeente}`,
      preheader: "De moties van deze week in jouw gemeente.",
      bodyHtml: body,
      action: { url: doel, label: "Bekijk alle moties" },
      settingsUrl: `${cfg.publicUrl}/profiel#notificaties`,
    }),
  };
}

/**
 * De onboardingmail, een paar dagen na het aanmaken van het account.
 *
 * Geen uitgebreide handleiding, maar drie dingen die iemand meteen kan doen:
 * de moties in de eigen gemeente bekijken, meedoen in de community en zelf
 * een motie indienen. De link naar de profielinstellingen staat in de voet.
 */
export function onboardingMail({ email, username, gemeente, url }) {
  const cfg = mailConfig();
  const doel = url || `${cfg.publicUrl}/moties`;
  const plaats = gemeente ? ` in ${gemeente}` : "";
  const subject = `Zo doe je mee op ${brand.name}`;
  const kop = `Hoi${username ? ` ${username}` : ""},`;

  const text = [
    kop,
    "",
    `Je account bij ${brand.name} staat een paar dagen klaar. Zo doe je mee${plaats}:`,
    "",
    "1. Bekijk de moties van je gemeente en lees waar de raad over beslist.",
    "2. Stem of reageer op een motie die je belangrijk vindt.",
    "3. Stel een vraag in de community of dien zelf een burgermotie in.",
    "",
    doel,
    "",
    "Je mening telt lokaal.",
    "",
    "Tot snels,",
    `Het team van ${brand.name}`,
  ].join("\n");

  const body = `
                <p style="margin:0 0 16px;">${escapeHtml(kop)}</p>
                <p style="margin:0 0 18px;">Je account bij ${brand.name} staat een paar dagen klaar. Zo doe je mee${escapeHtml(plaats)}:</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:15px;line-height:1.6;color:${KLEUR.tekst};">
                      <strong>1.</strong> Bekijk de moties van je gemeente en lees waar de raad over beslist.
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:15px;line-height:1.6;color:${KLEUR.tekst};">
                      <strong>2.</strong> Stem of reageer op een motie die je belangrijk vindt.
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;background:${KLEUR.surface2};border:1px solid ${KLEUR.rand};border-radius:12px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:15px;line-height:1.6;color:${KLEUR.tekst};">
                      <strong>3.</strong> Stel een vraag in de community of dien zelf een burgermotie in.
                    </td>
                  </tr>
                </table>
                <p style="margin:0;">Je mening telt lokaal.</p>
      `;

  return {
    to: email,
    subject,
    text,
    html: shell({
      title: `Zo doe je mee op ${brand.name}`,
      preheader: "Drie manieren om vandaag mee te doen in je gemeente.",
      bodyHtml: body,
      action: { url: doel, label: "Bekijk de moties" },
      settingsUrl: `${cfg.publicUrl}/profiel#notificaties`,
    }),
  };
}
