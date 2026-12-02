const supabaseUrlEnv = "NEXT_PUBLIC_SUPABASE_URL";
const supabaseAnonKeyEnv = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

export type SupabasePublicEnv =
  { ok: true; url: string; anonKey: string } | { ok: false; missing: string[] };

/**
 * Reads the public Supabase env vars. The anon key is safe in the browser
 * only because Row Level Security limits what it can do. Never read a
 * service_role key here: this module is imported by the browser client.
 */
export function readSupabasePublicEnv(): SupabasePublicEnv {
  const url = process.env[supabaseUrlEnv]?.trim() ?? "";
  const anonKey = process.env[supabaseAnonKeyEnv]?.trim() ?? "";
  const missing = [
    url ? null : supabaseUrlEnv,
    anonKey ? null : supabaseAnonKeyEnv,
  ].filter((name): name is string => name !== null);

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  return { ok: true, url, anonKey };
}
