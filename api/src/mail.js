// Uitgaande mail via de eigen SMTP-relay.
//
// De API heeft geen npm-dependencies, dus dit is een kleine SMTP-client
// op basis van node:net.
//
// De verbinding loopt over Tailscale, dus die is al versleuteld. We
// sturen geen SMTP-wachtwoord: de relay vertrouwt het bron-IP.
//
// Er is ook een console-modus: zet COMOTIE_MAIL_MODE=console voor
// testwerk zonder SMTP-relay. De mail wordt dan naar stdout gelogd
// en sendMail geeft { ok: true } terug.

import net from "node:net";
import { randomBytes } from "node:crypto";
import { brand } from "./branding.js";

const CRLF = "\r\n";

function config() {
  const mode = (process.env.COMOTIE_MAIL_MODE || "smtp").toLowerCase();
  return {
    mode,
    host: process.env.COMOTIE_MAIL_SMTP_HOST || "",
    port: Number(process.env.COMOTIE_MAIL_SMTP_PORT || 25),
    from: process.env.COMOTIE_MAIL_FROM || `${brand.name} <${brand.noreplyEmail}>`,
    replyTo: process.env.COMOTIE_MAIL_REPLY_TO || brand.contactEmail,
    publicUrl: (process.env.COMOTIE_PUBLIC_URL || brand.publicUrl).replace(/\/$/, ""),
    timeoutMs: Number(process.env.COMOTIE_MAIL_TIMEOUT_MS || 15000),
  };
}

/** Haal alleen het adresdeel uit "Naam <adres@dom>". */
export function extractAddress(value) {
  const match = /<([^>]+)>/.exec(String(value || ""));
  return (match ? match[1] : String(value || "")).trim();
}

/** RFC 2047: niet-ASCII headers als base64, zodat het onderwerp leesbaar blijft. */
function encodeHeader(value) {
  const text = String(value || "");
  // eslint-disable-next-line no-control-regex
  if (/^[\x20-\x7e]*$/.test(text)) return text;
  return `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

/** Dot-stuffing: een regel die met een punt begint krijgt er een extra bij. */
function dotStuff(body) {
  return body.replace(/\r?\n/g, CRLF).replace(/^\./gm, "..");
}

/**
 * Leest SMTP-responses. Een respons bestaat uit één of meer regels;
 * alleen een regel met een spatie na de code (bv. "250 OK") sluit hem af.
 */
function createReader(socket) {
  let buffer = "";
  let lines = [];
  const waiters = [];

  const fail = (err) => {
    while (waiters.length) waiters.shift().reject(err);
  };

  socket.setEncoding("utf8");
  socket.on("data", (chunk) => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf(CRLF)) !== -1) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + CRLF.length);
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        const response = lines.join("\n");
        lines = [];
        const waiter = waiters.shift();
        if (waiter) waiter.resolve(response);
      }
    }
  });
  socket.on("error", fail);
  socket.on("close", () => fail(new Error("SMTP-verbinding gesloten")));

  return {
    read() {
      return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
    },
  };
}

function expectCode(response, prefix, label) {
  const code = Number(String(response || "").slice(0, 3));
  if (!Number.isFinite(code) || code < 200 || code >= 400 || !String(response).startsWith(prefix)) {
    throw new Error(`${label} mislukt: ${String(response || "").slice(0, 200)}`);
  }
  return response;
}

/**
 * Stuur één mail. Geeft { ok: true } terug of gooit een Error met de
 * reden. De body wordt nooit gelogd: die kan een reset-token bevatten.
 */
export async function sendMail({ to, subject, text, html }) {
  const cfg = config();
  const toAddress = extractAddress(to);
  if (!toAddress || !toAddress.includes("@")) {
    throw new Error("Geen geldig ontvangeradres");
  }

  // Console-modus: log de mail en geef ok terug, zonder SMTP.
  if (cfg.mode === "console") {
    console.log("[mail-console] Aan:", toAddress);
    console.log("[mail-console] Onderwerp:", subject);
    console.log("[mail-console] Tekst:", (text || "").slice(0, 500));
    return { ok: true };
  }

  if (!cfg.host) {
    throw new Error("COMOTIE_MAIL_SMTP_HOST is niet ingesteld. Zet COMOTIE_MAIL_MODE=console voor lokaal testwerk.");
  }

  const boundary = `----=_Comotie_${randomBytes(12).toString("hex")}`;
  const headers = [
    `From: ${cfg.from}`,
    `Reply-To: ${cfg.replyTo}`,
    `To: ${toAddress}`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomBytes(12).toString("hex")}@${brand.domain}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  // De body is het MIME-deel. De headers horen erboven, met een lege
  // regel ertussen. Zonder die headers heeft de mail geen afzender,
  // geen onderwerp en geen MIME-type: Postfix wijst hem dan af.
  const body = [
    `--${boundary}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    text || "",
    `--${boundary}`,
    "Content-Type: text/html; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    html || "",
    `--${boundary}--`,
    "",
  ].join("\n");

  const bericht = headers.join(CRLF) + CRLF + CRLF + body;

  const socket = net.createConnection({ host: cfg.host, port: cfg.port });
  socket.setTimeout(cfg.timeoutMs, () => socket.destroy(new Error("SMTP-timeout")));

  await new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("error", reject);
  });

  const reader = createReader(socket);
  const command = async (line, prefix, label) => {
    socket.write(line + CRLF);
    return expectCode(await reader.read(), prefix, label);
  };

  try {
    expectCode(await reader.read(), "220", "SMTP-groet");
    await command("EHLO comotie-api", "250", "EHLO");
    await command(`MAIL FROM:<${extractAddress(cfg.from)}>`, "250", "MAIL FROM");
    await command(`RCPT TO:<${toAddress}>`, "250", "RCPT TO");
    await command("DATA", "354", "DATA");
    socket.write(dotStuff(bericht) + CRLF + "." + CRLF);
    expectCode(await reader.read(), "250", "MAIL-body");
    try {
      await command("QUIT", "221", "QUIT");
    } catch {
      /* de mail is al verstuurd; een mislukte QUIT is niet erg */
    }
    return { ok: true };
  } finally {
    socket.end();
  }
}

/**
 * Stuur een mail zonder de aanroeper te laten falen. Logt alleen de reden,
 * nooit de inhoud (die kan een token bevatten).
 */
export async function sendMailSafe(payload) {
  try {
    await sendMail(payload);
    return { ok: true };
  } catch (err) {
    console.error("[comotie-api] mail kon niet worden verzonden:", err?.message || err);
    return { ok: false, error: err?.message || "mailfout" };
  }
}

export { config as mailConfig };
