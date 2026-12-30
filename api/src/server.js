// Zelfgehoste datalaag voor de moties.
//
// Vervangt Supabase voor de app-data: moties, stemmen, reacties,
// handtekeningen, profielen en bestanden. Accounts blijven bij Supabase
// Auth (het inloggedrag verandert dus niet voor bezoekers).
//
// Draait op node:http + node:sqlite, zonder npm-dependencies.

import { createServer } from "node:http";
import { readFile, writeFile, stat, unlink, mkdir } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { extname, join, normalize, basename, dirname } from "node:path";
import { randomUUID } from "node:crypto";

import { db, FILES_DIR, UPLOADS_DIR } from "./db.js";
import { runQuery, runRpc, QueryError, assertTable, fetchRows } from "./query.js";
import {
  verifyToken,
  tokenFromRequest,
  userFromRequest,
  loadProfile,
  ensureProfile,
  isAdmin,
  isModerator,
} from "./auth.js";
import { authorizeWrite, AuthzError, readScope, SCOPED_READ_TABLES, profileReadScope } from "./authorization.js";
import {
  naSchrijfactie,
  herinnerDeadline,
  gemeenteNieuws,
  wekelijkseDigest,
  onboardingMails,
} from "./notifications.js";
import { handleDaoRpc, handleDaoService } from "./dao.js";
import { handleSeoRequest } from "./seo.js";
import {
  exporteerAccount,
  verwijderAccount,
  startAvgOpruiming,
} from "./avg.js";
import { clientIp } from "./signup.js";
import {
  handleSignupLocal,
  handleLogin,
  handleLogout,
  handleSession,
  handleRefresh,
  handlePasswordChange,
  handlePasswordResetRequest,
  handlePasswordResetConfirm,
  handleAdminSetPassword,
  handleAdminCreateUser,
  handleProfileSync,
  handleEmailConfirm,
  handleEmailResend,
} from "./auth_routes.js";
import {
  handleSimplifyMotion,
  handleSimplifyGemeenteMotie,
  handleBurgerinitiatiefPdf,
} from "./features.js";

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY = 12 * 1024 * 1024; // 12 MB

// Interne service-token voor de agent en de beheerder. Zonder deze token
// is de interne service-route (taken, beheerder-comments) niet bereikbaar.
// De token staat in de .env van de API, nooit in de code.
const SERVICE_TOKEN = process.env.COMOTIE_SERVICE_TOKEN || "";

const MIME = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new QueryError("Payload te groot", 413));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    throw new QueryError("Ongeldige JSON", 400);
  }
}

/**
 * Klopt dit verzoek bij de interne service-route? Vergelijkt de token
 * uit de header met COMOTIE_SERVICE_TOKEN uit de omgeving.
 */
function isServiceRequest(req) {
  if (!SERVICE_TOKEN) return false;
  const header = req.headers["x-comotie-service-token"];
  if (typeof header !== "string" || !header.length) return false;
  if (header.length !== SERVICE_TOKEN.length) return false;
  let diff = 0;
  for (let i = 0; i < header.length; i++) {
    diff |= header.charCodeAt(i) ^ SERVICE_TOKEN.charCodeAt(i);
  }
  return diff === 0;
}

/** Bescherm het pad tegen traversal. */
function safeJoin(base, name) {
  const clean = normalize(name).replace(/^(..[/\\])+/, "");
  const full = join(base, clean);
  if (!full.startsWith(base)) throw new QueryError("Ongeldig pad", 400);
  return full;
}

async function serveFile(res, path, downloadName) {
  try {
    const info = await stat(path);
    if (!info.isFile()) throw new Error("geen bestand");
    const type = MIME[extname(path).toLowerCase()] || "application/octet-stream";
    const headers = {
      "Content-Type": type,
      "Content-Length": info.size,
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    };
    if (downloadName) {
      headers["Content-Disposition"] =
        'attachment; filename="' + downloadName.replace(/[^a-zA-Z0-9._-]/g, "_") + '"';
    }
    res.writeHead(200, headers);
    createReadStream(path).pipe(res);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Niet gevonden");
  }
}

/**
 * Parse een filename uit een multipart-body (vereenvoudigd).
 * Werkt op byte-niveau, zodat binaire uploads intact blijven.
 */
function parseMultipart(buffer, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!m) return null;
  const boundary = "--" + (m[1] || m[2]).trim();
  const CRLF = String.fromCharCode(13, 10);
  const parts = buffer.toString("binary").split(boundary);

  let file = null;
  const fields = {};

  for (const part of parts) {
    const bodyStart = part.indexOf(CRLF + CRLF);
    if (bodyStart === -1) continue;

    const headerText = part.slice(0, bodyStart);
    const headerLines = headerText.split(CRLF);
    const disposition = headerLines.join(" ");

    const nameMatch = /name="([^"]*)"/.exec(disposition);
    const filenameMatch = /filename="([^"]*)"/.exec(disposition);

    // De body eindigt op de CRLF vlak voor de volgende grens.
    let body = part.slice(bodyStart + 4);
    if (body.endsWith(CRLF)) body = body.slice(0, -2);

    if (filenameMatch) {
      const typeLine = headerLines.find(
        (l) => l.toLowerCase().indexOf("content-type:") === 0,
      );
      const type = typeLine
        ? typeLine.slice(typeLine.indexOf(":") + 1).trim()
        : "application/octet-stream";
      // Alleen het eerste bestand telt; een extra bestand wordt genegeerd.
      if (!file) {
        file = {
          filename: basename(filenameMatch[1]),
          contentType: type,
          data: Buffer.from(body, "binary"),
        };
      }
      continue;
    }

    // Een gewoon tekstveld, zoals het gewenste opslagpad.
    if (nameMatch) {
      fields[nameMatch[1]] = Buffer.from(body, "binary").toString("utf8");
    }
  }

  if (!file) return null;
  return { ...file, fields };
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    sendJson(res, 204, {});
    return;
  }

  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;

  try {
    // ---------------------------------------------------------- SEO
    // Unieke, crawlbare HTML per motie en de dynamische sitemap.
    // Dit zijn de enige routes die buiten /api/ vallen; nginx stuurt
    // ze hierheen.
    if (!path.startsWith("/api/") && handleSeoRequest(req, res, path)) {
      return;
    }

    // ---------------------------------------------------------- health
    if (path === "/api/health") {
      const motions = db.prepare("SELECT COUNT(*) AS n FROM motions").get();
      const pdfs = db.prepare("SELECT COUNT(*) AS n FROM motion_attachments").get();
      const ideen = db.prepare("SELECT COUNT(*) AS n FROM dao_ideeen").get();
      // De geschrapte gemeentemoties. Zonder dit getal zegt de
      // healthcheck niets over de inhoud van de site: 'motions' telt
      // alleen de moties die met de hand zijn aangemaakt.
      const gemeentenoties = db.prepare(
        "SELECT COUNT(*) AS n FROM gemeente_moties").get();
      sendJson(res, 200, {
        ok: true,
        service: "comotie-api",
        motions: Number(motions.n),
        attachments: Number(pdfs.n),
        dao_ideen: Number(ideen.n),
        gemeente_moties: Number(gemeentenoties.n),
        time: new Date().toISOString(),
      });
      return;
    }

    // ---------------------------------------------------------- signup
    // Registratie loopt via de eigen API: het account en het wachtwoord
    // staan in onze eigen database (scrypt). De gebruiker is daarna meteen
    // ingelogd via een httpOnly-cookie.
    if (path === "/api/auth/signup" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handleSignupLocal(body, clientIp(req), res);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status =
          err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- login
    if (path === "/api/auth/login" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const user = await handleLogin(body, clientIp(req), res, req);
        sendJson(res, 200, { data: { user }, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- logout
    if (path === "/api/auth/logout" && req.method === "POST") {
      try {
        await handleLogout(req, res);
        sendJson(res, 200, { data: { ok: true }, error: null });
      } catch (err) {
        console.error("[comotie-api]", err);
        sendJson(res, 500, {
          data: null,
          error: { message: "Uitloggen mislukt" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- AVG: export
    if (path === "/api/account/export" && req.method === "POST") {
      try {
        const user = await userFromRequest(req);
        if (!user) {
          sendJson(res, 401, { data: null, error: { message: "Niet ingelogd" } });
          return;
        }
        const data = exporteerAccount(user.id);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        console.error("[comotie-api] export mislukt:", err?.message || err);
        sendJson(res, 500, { data: null, error: { message: "Export mislukt" } });
      }
      return;
    }

    // ---------------------------------------------------------- AVG: verwijderen
    if (path === "/api/account/delete" && req.method === "POST") {
      try {
        const user = await userFromRequest(req);
        if (!user) {
          sendJson(res, 401, { data: null, error: { message: "Niet ingelogd" } });
          return;
        }
        const body = await readJson(req);
        if (!body || body.bevestig !== true) {
          sendJson(res, 400, {
            data: null,
            error: { message: "Bevestig eerst dat je je account wilt verwijderen." },
          });
          return;
        }
        const profiel = db.prepare("SELECT user_role, is_admin FROM profiles WHERE id = ?").get(user.id);
        if (profiel && (Number(profiel.is_admin) === 1 || profiel.user_role === "admin")) {
          sendJson(res, 403, {
            data: null,
            error: { message: "Een beheerdersaccount kan niet via deze route worden verwijderd." },
          });
          return;
        }
        const uitkomst = verwijderAccount(user.id, { reden: "verzoek" });
        sendJson(res, 200, { data: uitkomst, error: null });
      } catch (err) {
        console.error("[comotie-api] account verwijderen mislukt:", err?.message || err);
        sendJson(res, 500, { data: null, error: { message: "Verwijderen mislukt" } });
      }
      return;
    }

    // ---------------------------------------------------------- sessie
    if (path === "/api/auth/session" && req.method === "GET") {
      try {
        const { user } = await handleSession(req);
        sendJson(res, 200, { data: { user }, error: null });
      } catch (err) {
        console.error("[comotie-api]", err);
        sendJson(res, 500, {
          data: null,
          error: { message: "Sessie niet beschikbaar" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- refresh
    if (path === "/api/auth/refresh" && req.method === "POST") {
      try {
        const { user } = await handleRefresh(req, res);
        sendJson(res, 200, { data: { user }, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Sessie verlopen" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- wachtwoord
    if (path === "/api/auth/password" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handlePasswordChange(body, req, res);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ------------------------------------------------- reset aanvragen
    if (path === "/api/auth/password-reset-request" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handlePasswordResetRequest(body);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------- reset afronden met de link uit de mail
    if (path === "/api/auth/password-reset-confirm" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handlePasswordResetConfirm(body);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------- e-mailadres bevestigen
    // De token komt uit de bevestigingsmail. Het account is meteen
    // bruikbaar; de bevestiging is alleen nodig voor burgermoties.
    if (path === "/api/auth/email-bevestigen" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handleEmailConfirm(body);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------- bevestigingsmail opnieuw sturen
    if (path === "/api/auth/bevestigingsmail-opnieuw" && req.method === "POST") {
      try {
        const data = await handleEmailResend(req, res);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------- beheerder maakt een account aan
    if (path === "/api/auth/admin/create-user" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handleAdminCreateUser(body, req);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ------------------------------- beheerder zet een wachtwoord
    if (path === "/api/auth/admin/set-password" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handleAdminSetPassword(body, req);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ------------------------------------------------- profiel-sync
    // De gekozen rol uit de signup-metadata wordt hier vastgelegd.
    if (path === "/api/auth/profile-sync" && req.method === "POST") {
      const body = await readJson(req);
      try {
        const data = await handleProfileSync(body, req);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status = err instanceof QueryError ? err.status || 400 : 500;
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- query
    if (path.startsWith("/api/q/") && req.method === "POST") {
      const table = path.slice("/api/q/".length);
      assertTable(table);
      const spec = await readJson(req);

      // Schrijfacties vereisen een ingelogde gebruiker.
      const writeOp = ["insert", "update", "upsert", "delete"].includes(spec.op);
      let user = null;
      let profile = null;
      let readerProfile = null;
      if (writeOp) {
        user = await userFromRequest(req);
        if (!user) {
          sendJson(res, 401, { data: null, error: { message: "Niet ingelogd" } });
          return;
        }
        // Het profiel wordt server-side aangemaakt als het nog ontbreekt,
        // zodat de gemeente ook voor een verse aanmelding meteen vastligt.
        profile = ensureProfile(user);
      } else if (table === "profiles") {
        // Bij het ophalen van het eigen profiel maken we het zo nodig aan.
        // De frontend leest het profiel direct na het inloggen.
        const maybeUser = await userFromRequest(req);
        if (maybeUser) readerProfile = ensureProfile(maybeUser);
      }

      // De leesroute heeft een scope. Een burger, raadslid of griffier
      // leest alleen moties uit de gemeente van het eigen profiel; een
      // beheerder ziet alles. De scope komt uit het profiel, niet uit de
      // filterspecificatie van de client, en laat zich dus niet weghalen.
      let scope = null;
      if (!writeOp && SCOPED_READ_TABLES.has(table)) {
        const reader = await userFromRequest(req);
        if (reader) {
          const scopedProfile = ensureProfile(reader);
          scope = readScope(table, {
            profile: scopedProfile,
            isAdmin: isAdmin(scopedProfile),
            isModerator: isModerator(scopedProfile),
          });
        }
      }

      // Profielen dragen persoonsgegevens. Zonder Beheerderstatus leest een
      // bezoeker alleen de publieke velden, en een ingelogde gebruiker
      // daarnaast alle velden van het EIGEN profiel. De beperking zit in de
      // SQL, dus een client kan ze niet wegvragen.
      if (!writeOp && table === "profiles") {
        const profielLimiet = profileReadScope({
          profile: readerProfile,
          isAdmin: isAdmin(readerProfile),
          isModerator: isModerator(readerProfile),
        });
        if (profielLimiet) scope = { ...(scope || {}), ...profielLimiet };
      }

      // De schrijfactie wordt getoetst aan de gemeente van de gebruiker.
      // De client levert alleen de intentie; de server bepaalt de grens.
      if (writeOp) {
        try {
          authorizeWrite(table, spec, {
            user,
            profile,
            isAdmin: isAdmin(profile),
            isModerator: isModerator(profile),
          });
        } catch (err) {
          if (err instanceof AuthzError) {
            sendJson(res, err.status || 403, {
              data: null,
              error: { message: err.message },
            });
            return;
          }
          throw err;
        }
      }

      // Bij een statuswijziging van een motie moeten we weten hoe de
      // status daarvoor was. Die lezen we dus voor de update.
      let motieVoorUpdate = null;
      if (table === "motions" && (spec.op === "update" || spec.op === "upsert")) {
        motieVoorUpdate = fetchRows("motions", spec.filters || []);
      }

      const result = runQuery(table, spec, scope);

      // Na een reactie, een stem, een like of een statuswijziging
      // maakt de server zelf de meldingen aan. De melding gaat in de app
      // binnen, en per mail als de voorkeur aanstaat.
      try {
        await naSchrijfactie(table, spec, result, {
          userId: user ? user.id : null,
          motieVoorUpdate,
        });
      } catch (err) {
        // Een mislukte melding mag de schrijfactie niet blokkeren.
        console.error("[comotie-api] melding mislukt:", err?.message || err);
      }

      sendJson(res, 200, { data: result.data, error: null, count: result.count });
      return;
    }

    // ---------------------------------------------------------- rpc
    if (path.startsWith("/api/rpc/") && req.method === "POST") {
      const name = path.slice("/api/rpc/".length);
      const args = await readJson(req);
      const user = await userFromRequest(req);
      if (name === "can_change_gemeente") {
        // De gebruiker comes uit het token, nooit uit de aanvraag.
        if (!user) {
          sendJson(res, 200, { data: false, error: null });
          return;
        }
        args._user_id = user.id;
      }

      // De DAO-module heeft eigen regels (quorum, tellers, limieten) en
      // schrijft via de dao_*-rpc's in dao.js.
      if (name.startsWith("dao_")) {
        const profile = user ? ensureProfile(user) : null;
        const ctx = {
          user,
          profile,
          isAdmin: isAdmin(profile),
          isModerator: isModerator(profile),
          service: isServiceRequest(req),
        };
        try {
          const data = handleDaoRpc(name, args, ctx);
          sendJson(res, 200, { data, error: null });
        } catch (err) {
          const status =
            err instanceof AuthzError || err instanceof QueryError
              ? err.status || 403
              : 500;
          if (status >= 500) console.error("[comotie-api]", err);
          sendJson(res, status, {
            data: null,
            error: { message: err.message || "Serverfout" },
          });
        }
        return;
      }

      // De RPC's draaien met de context van de aanroeper. De client levert
      // die niet aan: de server leest de sessie en bepaalt de rechten.
      const rpcProfile = user ? ensureProfile(user) : null;
      const rpcCtx = {
        user,
        profile: rpcProfile,
        isAdmin: isAdmin(rpcProfile),
        isModerator: isModerator(rpcProfile),
        service: isServiceRequest(req),
      };
      try {
        const data = runRpc(name, args, rpcCtx);
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status =
          err instanceof AuthzError || err instanceof QueryError
            ? err.status || 403
            : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // --------------------------------------------------- interne service
    // De agent en de beheerder schrijven taken en beheerder-comments via
    // deze route, met de interne service-token in plaats van een
    // gebruikers-token uit Supabase.
    if (path.startsWith("/api/dao/service/") && req.method === "POST") {
      const action = path.slice("/api/dao/service/".length);
      if (!isServiceRequest(req)) {
        sendJson(res, 403, {
          data: null,
          error: { message: "Ongeldig service-token" },
        });
        return;
      }
      const body = await readJson(req);
      try {
        const data = handleDaoService(action, body, {
          user: null,
          profile: null,
          isAdmin: true,
          service: true,
        });
        sendJson(res, 200, { data, error: null });
      } catch (err) {
        const status =
          err instanceof AuthzError || err instanceof QueryError
            ? err.status || 403
            : 500;
        if (status >= 500) console.error("[comotie-api]", err);
        sendJson(res, status, {
          data: null,
          error: { message: err.message || "Serverfout" },
        });
      }
      return;
    }

    // ---------------------------------------------------------- functies
    // Vervangen de Supabase-edge-functions, zodat ze niet meer naar de
    // Supabase-tabel kijken maar naar onze eigen database.
    if (path === "/api/simplify-motion-text" && req.method === "POST") {
      const result = await handleSimplifyMotion(await readJson(req));
      sendJson(res, result.status, result.json);
      return;
    }

    if (path === "/api/simplify-gemeente-motion-text" && req.method === "POST") {
      const result = await handleSimplifyGemeenteMotie(await readJson(req));
      sendJson(res, result.status, result.json);
      return;
    }

    if (path === "/api/burgerinitiatief-pdf" && req.method === "POST") {
      const result = handleBurgerinitiatiefPdf(await readJson(req));
      if (result.html) {
        const body = Buffer.from(result.html, "utf8");
        res.writeHead(result.status, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": body.length,
          "Access-Control-Allow-Origin": "*",
        });
        res.end(body);
      } else {
        sendJson(res, result.status, result.json);
      }
      return;
    }

    // ---------------------------------------------------------- bestanden
    // Bijlage (PDF van een motie) ophalen via het attachment-id.
    if (path.startsWith("/api/files/") && req.method === "GET") {
      const id = path.slice("/api/files/".length);
      const row = db.prepare("SELECT * FROM motion_attachments WHERE id = ?").get(id);
      if (!row) {
        sendJson(res, 404, { error: "Bijlage niet gevonden" });
        return;
      }
      // Het bestand op schijf heet <id zonder 'att-'.pdf. De file_url in de
      // database is de publieke URL, dus die is hier niet bruikbaar.
      const diskName =
        row.file_url && !String(row.file_url).startsWith("/api/")
          ? row.file_url
          : id.replace(/^att-/, "") + ".pdf";
      const file = safeJoin(FILES_DIR, diskName);
      await serveFile(res, file, row.filename);
      return;
    }

    // Storage-upload (bijvoorbeeld avatars), vervangt Supabase Storage.
    if (path.startsWith("/api/storage/") && req.method === "POST") {
      const bucket = path.slice("/api/storage/".length).replace(/\/+$/, "");
      if (!/^[a-z0-9_-]+$/i.test(bucket)) throw new QueryError("Ongeldige bucket", 400);
      const user = await userFromRequest(req);
      if (!user) {
        sendJson(res, 401, { error: "Niet ingelogd" });
        return;
      }
      const raw = await readBody(req);
      const parsed = parseMultipart(raw, req.headers["content-type"]);
      if (!parsed) throw new QueryError("Upload kon niet gelezen worden", 400);
      // Het gevraagde pad bepaalt waar het bestand komt te staan. Zo
      // klopt de publieke URL die de client bouwt ook. Zonder eigen pad
      // maken we er zelf één met een unieke naam.
      const gevraagd = String(parsed.fields.path || "").trim();
      const name = gevraagd
        ? gevraagd.replace(/^\/+/, "")
        : basename(parsed.filename) + "-" + randomUUID().slice(0, 8);
      const target = safeJoin(join(UPLOADS_DIR, bucket), name);
      // De map per bucket bestaat nog niet altijd; zonder die map faalt
      // elke upload met ENOENT.
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, parsed.data);
      const publicPath = bucket + "/" + name;
      sendJson(res, 200, { path: publicPath, key: basename(name), fullPath: target });
      return;
    }

    // Storage-bestand ophalen (publieke URL).
    if (path.startsWith("/api/storage/") && req.method === "GET") {
      const rest = path.slice("/api/storage/".length);
      const file = safeJoin(UPLOADS_DIR, rest);
      await serveFile(res, file);
      return;
    }

    // Storage-bestand verwijderen.
    if (path.startsWith("/api/storage/") && req.method === "DELETE") {
      const rest = path.slice("/api/storage/".length);
      const file = safeJoin(UPLOADS_DIR, rest);
      try {
        await unlink(file);
      } catch {
        /* al weg: prima */
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: "Onbekende route: " + path });
  } catch (err) {
    const status = err instanceof QueryError ? err.status : 500;
    if (status >= 500) console.error("[comotie-api]", err);
    sendJson(res, status, { error: err.message || "Serverfout" });
  }
});

server.listen(PORT, HOST, () => {
  console.log("[comotie-api] luistert op http://" + HOST + ":" + PORT);
});

// De deadline-herinnering.
//
// Er draait geen scheduler op de VPS, dus de server belt zichzelf eenmaal
// per dag. Bij het opstarten loopt de eerste ronde meteen mee; een
// herinnering is eenmalig per motie per dag, dus een extra ronde levert
// geen dubbele mail op.
function herinneringStarten() {
  const loop = async () => {
    try {
      await herinnerDeadline();
    } catch (err) {
      console.error("[comotie-api] deadline-herinnering mislukt:", err?.message || err);
    }
    try {
      const bundels = await gemeenteNieuws();
      if (bundels.length) {
        console.log(
          "[comotie-api] gemeentenieuws: " +
            bundels.length +
            " melding(en), " +
            bundels.filter((b) => b.mail).length +
            " mail(s)",
        );
      }
    } catch (err) {
      console.error("[comotie-api] gemeentenieuws mislukt:", err?.message || err);
    }
  };
  setTimeout(loop, 15000);
  setInterval(loop, 24 * 3600 * 1000);
}
herinneringStarten();

// De tweewekelijkse gemeenteselectie.
//
// Dinsdag en vrijdag, in de ochtend. De lus draait elk uur; zo maakt het
// niet uit wanneer de server herstart. Een digest per gebruiker per dag
// wordt in de database afgevangen, dus een extra ronde geeft geen dubbele
// mail.
function wekelijkseMailStarten() {
  const loop = async () => {
    const nu = new Date();
    const dag = nu.getDay();
    if (dag !== 2 && dag !== 5) return;
    if (nu.getHours() < 8 || nu.getHours() > 12) return;
    try {
      const uitkomst = await wekelijkseDigest();
      if (uitkomst.length) {
        console.log(
          "[comotie-api] wekelijkse selectie: " +
            uitkomst.length +
            " melding(en), " +
            uitkomst.filter((b) => b.mail).length +
            " mail(s)",
        );
      }
    } catch (err) {
      console.error(
        "[comotie-api] wekelijkse selectie mislukt:",
        err?.message || err,
      );
    }
  };
  setTimeout(loop, 45000);
  setInterval(loop, 60 * 60 * 1000);
}
wekelijkseMailStarten();

// De onboardingmail: een paar dagen na het aanmaken van het account.
//
// De controle draait een paar keer per dag. De functie zelf zorgt voor
// een marge van drie tot veertien dagen en onthoudt per account of de
// mail al verstuurd is.
function onboardingStarten() {
  const loop = async () => {
    try {
      const uitkomst = await onboardingMails();
      if (uitkomst.length) {
        console.log(
          "[comotie-api] onboarding: " +
            uitkomst.filter((r) => r.mail).length +
            " mail(s)",
        );
      }
    } catch (err) {
      console.error("[comotie-api] onboarding mislukt:", err?.message || err);
    }
  };
  setTimeout(loop, 90 * 1000);
  setInterval(loop, 6 * 3600 * 1000);
}
onboardingStarten();

// De AVG-opruiming: inactieve accounts na 12 maanden, reacties na 24 maanden.
startAvgOpruiming();
