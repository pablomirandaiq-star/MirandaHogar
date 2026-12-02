import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { readSupabasePublicEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

export async function createClient() {
  const env = readSupabasePublicEnv();

  if (!env.ok) {
    throw new Error(
      `Faltan variables de Supabase: ${env.missing.join(", ")}. Copiá .env.example a .env.local.`,
    );
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot write cookies. src/middleware.ts refreshes
          // the session and persists the updated cookies on the response.
        }
      },
    },
  });
}
