// Eigen login-client.
//
// Vervangt Supabase Auth. De sessie zit in een httpOnly-cookie die de
// server zet; de browser hoeft dus geen token te bewaren of mee te sturen.
// Deze client heeft hetzelfde oppervlak als supabase-js auth, zodat de
// bestaande aanroepen in de app (signInWithPassword, getSession,
// onAuthStateChange, ...) ongewijzigd blijven werken.

import { API_BASE } from "@/integrations/comotie-api/base";

const AUTH_BASE = API_BASE.endsWith("/api") ? API_BASE : `${API_BASE.replace(/\/$/, "")}/api`;

export interface AuthUser {
  id: string;
  email: string;
  user_metadata: Record<string, any>;
  /** Of het e-mailadres van het account bevestigd is. */
  email_bevestigd?: boolean;
}

export interface AuthSession {
  access_token: string;
  user: AuthUser;
  expires_at: number;
}

export interface AuthError {
  message: string;
  status?: number;
}

type Listener = (event: string, session: AuthSession | null) => void;

const listeners = new Set<Listener>();
let cachedSession: AuthSession | null = null;
let loaded = false;

// Bij het opstarten vragen we de sessie een keer op. Daarna is de sessie
// in het geheugen; de cookie bepaalt de waarheid.
async function loadSession(): Promise<AuthSession | null> {
  if (loaded) return cachedSession;
  try {
    const res = await fetch(`${AUTH_BASE}/auth/session`, {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) {
      cachedSession = null;
      loaded = true;
      return null;
    }
    const body = await res.json();
    const user = body?.data?.user || null;
    cachedSession = user ? makeSession(user) : null;
  } catch {
    cachedSession = null;
  }
  loaded = true;
  return cachedSession;
}

/**
 * Het token is niet meer nodig: de cookie reist automatisch mee.
 * We geven een lege string terug, zodat code die session.access_token
 * leest niet crasht. De API negeert de Authorization-header als er een
 * geldige sessie-cookie is.
 */
function makeSession(user: AuthUser): AuthSession {
  return {
    access_token: "",
    user,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
  };
}

function emit(event: string) {
  for (const listener of Array.from(listeners)) {
    try {
      listener(event, cachedSession);
    } catch (err) {
      console.error("auth listener error:", err);
    }
  }
}

async function post(path: string, body: unknown) {
  const res = await fetch(`${AUTH_BASE}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const raw = payload?.error;
    const message =
      typeof raw === "string"
        ? raw
        : raw?.message || "Er is een fout opgetreden.";
    return { ok: false as const, error: { message, status: res.status } };
  }
  return { ok: true as const, data: payload?.data ?? null };
}

/**
 * Zet de sessie in het geheugen en meldt de wijziging aan de luisteraars.
 */
async function refreshSessionCache() {
  loaded = false;
  cachedSession = null;
  await loadSession();
  emit("TOKEN_REFRESHED");
}

export const auth = {
  /**
   * De huidige sessie, of null als niemand ingelogd is.
   */
  async getSession() {
    const session = await loadSession();
    return { data: { session }, error: null };
  },

  /**
   * De huidige gebruiker, of null.
   */
  async getUser() {
    const session = await loadSession();
    return { data: { user: session?.user ?? null }, error: null };
  },

  /**
   * Log in met e-mailadres en wachtwoord.
   */
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const res = await post("/auth/login", { email, password });
    if (!res.ok) return { data: null, error: res.error };
    const user = (res.data as any)?.user as AuthUser;
    cachedSession = makeSession(user);
    loaded = true;
    emit("SIGNED_IN");
    return { data: { user, session: cachedSession }, error: null };
  },

  /**
   * Maak een account aan. Het account is meteen actief; de gebruiker
   * hoeft geen e-mail te verifi ren. De server stuurt een welkomstmail.
   *
   * De metadata gaat mee naar de server. De server bepaalt zelf welk
   * accounttype en welke gemeente worden opgeslagen.
   */
  async signUp({
    email,
    password,
    options,
  }: {
    email: string;
    password: string;
    options?: { data?: Record<string, any>; emailRedirectTo?: string };
  }) {
    const data = options?.data || {};
    const res = await post("/auth/signup", {
      email,
      password,
      username: data.username || "",
      full_name: data.full_name || "",
      user_role: data.user_role || "burger",
      gemeente: data.gemeente || "",
      party_name: data.party_name || null,
      terms_accepted: data.terms_accepted === true,
    });
    if (!res.ok) return { data: null, error: res.error };
    // Na de aanmelding is de sessie-cookie gezet. De gebruiker ophalen
    // geeft de canonieke user met de metadata.
    await refreshSessionCache();
    return {
      data: { user: cachedSession?.user ?? null, session: cachedSession },
      error: null,
    };
  },

  /**
   * Log uit. De server maakt de sessie ongeldig en wist de cookie.
   */
  async signOut() {
    try {
      await post("/auth/logout", {});
    } catch {
      /* ook als de server niet reageert wordt de lokale sessie gewist */
    }
    cachedSession = null;
    loaded = true;
    emit("SIGNED_OUT");
    return { error: null };
  },

  /**
   * Wachtwoord resetten.
   *
   * De gebruiker krijgt een mail met een link. De link bevat een token
   * dat naar /wachtwoord-reset gaat; daar kan het wachtwoord gezet
   * worden met resetPassword().
   */
  async resetPasswordForEmail(email: string, _opts?: unknown) {
    try {
      const res = await fetch(`${AUTH_BASE}/auth/password-reset-request`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        return { error: { message: "Het aanvragen van een reset is mislukt." } };
      }
    } catch {
      return { error: { message: "Het aanvragen van een reset is mislukt." } };
    }
    return { error: null };
  },

  /**
   * Zet een nieuw wachtwoord met de token uit de resetlink.
   */
  async resetPassword(token: string, password: string) {
    const res = await post("/auth/password-reset-confirm", { token, password });
    if (!res.ok) return { error: res.error };
    return { error: null };
  },

  /**
   * Bevestigt het e-mailadres met het token uit de bevestigingsmail.
   *
   * De server zet het account daarna als bevestigd. Een tweede keer
   * dezelfde link openen is veilig: het account verandert dan niet meer.
   */
  async confirmEmail(token: string) {
    const res = await post("/auth/email-bevestigen", { token });
    if (!res.ok) return { data: null, error: res.error };
    await refreshSessionCache();
    return { data: res.data, error: null };
  },

  /**
   * Vraagt de bevestigingsmail opnieuw aan.
   *
   * De mail gaat altijd naar het adres dat bij het eigen account hoort;
   * een ander adres kan niet worden opgegeven.
   */
  async resendConfirmationEmail() {
    const res = await post("/auth/bevestigingsmail-opnieuw", {});
    if (!res.ok) return { data: null, error: res.error };
    await refreshSessionCache();
    return { data: res.data, error: null };
  },

  /**
   * Luister op wijzigingen van de sessie.
   */
  onAuthStateChange(callback: Listener) {
    listeners.add(callback);
    // De eerste waarde doorgeven, zodat een component dat pas later
    // mount toet meteen weet of er iemand ingelogd is.
    loadSession().then((session) => {
      try {
        callback("INITIAL_SESSION", session);
      } catch (err) {
        console.error("auth listener error:", err);
      }
    });
    return {
      data: {
        subscription: {
          unsubscribe() {
            listeners.delete(callback);
          },
        },
      },
    };
  },

  /**
   * Werk de metadata van het eigen profiel bij (bv. het gekozen
   * accounttype). De server beslist of het wordt toegepast.
   */
  async syncProfile(user_role: string) {
    const res = await post("/auth/profile-sync", { user_role });
    if (!res.ok) return { data: null, error: res.error };
    await refreshSessionCache();
    return { data: res.data, error: null };
  },

  /**
   * Wijzig het eigen wachtwoord.
   *
   * De server controleert het huidige wachtwoord, zet het nieuwe
   * wachtwoord en stuurt een bevestigingsmail. De ingelogde sessie
   * blijft geldig: de gebruiker hoeft niet opnieuw in te loggen.
   */
  async changePassword(currentPassword: string, newPassword: string) {
    const res = await post("/auth/password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
    if (!res.ok) return { data: null, error: res.error };
    return { data: res.data, error: null };
  },

  /**
   * Beheerder maakt een account aan.
   *
   * Er wordt GEEN wachtwoord meegestuurd. De gebruiker kiest zelf een
   * wachtwoord via de link die de server mailt; die link is 24 uur
   * geldig en eenmalig bruikbaar.
   */
  async adminCreateUser(payload: {
    email: string;
    full_name: string;
    username?: string;
    user_role: string;
    gemeente: string;
    party_name?: string | null;
    phone_number?: string | null;
  }) {
    const res = await post("/auth/admin/create-user", payload);
    if (!res.ok) return { data: null, error: res.error };
    return { data: res.data, error: null };
  },

  /**
   * Beheerder of moderator stelt het wachtwoord van een gebruiker opnieuw
   * in. Het wachtwoord gaat niet per mail naar de gebruiker; die krijgt
   * een melding dat zijn wachtwoord is gewijzigd.
   */
  async adminSetPassword(email: string, newPassword: string) {
    const res = await post("/auth/admin/set-password", {
      email,
      new_password: newPassword,
    });
    if (!res.ok) return { data: null, error: res.error };
    return { data: res.data, error: null };
  },
};

export default auth;
