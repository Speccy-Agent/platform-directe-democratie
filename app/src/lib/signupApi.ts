// Registratie via de eigen API.
//
// De Send-Email-hook van het Supabase-project is defect: de gewone
// signup (supabase.auth.signUp) eindigt daardoor op HTTP 500 en er wordt
// geen account aangemaakt. Deze helper roept daarom de eigen API aan,
// die het account via de Supabase Admin-API aanmaakt en de kapotte hook
// omzeilt.
//
// Wordt alleen gebruikt als de gewone signup mislukt; zodra de hook
// hersteld is, doet de gewone Supabase-route het weer zelf.

import { API_BASE } from '@/integrations/comotie-api/client';

export interface SignupPayload {
  email: string;
  password: string;
  username: string;
  full_name: string;
  user_role: string;
  gemeente: string;
  party_name?: string | null;
  terms_accepted: boolean;
}

export interface SignupResult {
  ok: boolean;
  error?: string;
}

/**
 * Maakt een account aan via de eigen API.
 * Geeft ok=false met een Nederlandse foutmelding terug bij een fout.
 */
export async function signUpViaApi(payload: SignupPayload): Promise<SignupResult> {
  try {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = await res.json().catch(() => ({}));

    if (!res.ok) {
      const raw = body?.error;
      const message =
        typeof raw === 'string'
          ? raw
          : raw?.message || 'Het aanmaken van het account is mislukt.';
      return { ok: false, error: message };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Het aanmaken van het account is mislukt. Controleer je verbinding.',
    };
  }
}
