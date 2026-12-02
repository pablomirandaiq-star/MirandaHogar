import { createBrowserClient } from "@supabase/ssr";

import { readSupabasePublicEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

export function createClient() {
  const env = readSupabasePublicEnv();

  if (!env.ok) {
    throw new Error(
      `Faltan variables de Supabase: ${env.missing.join(", ")}. Copiá .env.example a .env.local.`,
    );
  }

  return createBrowserClient<Database>(env.url, env.anonKey);
}
