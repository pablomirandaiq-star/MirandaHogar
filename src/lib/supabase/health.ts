import "server-only";

import { readSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type SupabaseConnectionStatus =
  | { state: "missing-env"; missing: string[] }
  | { state: "ok"; host: string; service: string | null }
  | { state: "error"; host: string; message: string };

export async function checkSupabaseConnection(): Promise<SupabaseConnectionStatus> {
  const env = readSupabasePublicEnv();

  if (!env.ok) {
    return { state: "missing-env", missing: env.missing };
  }

  let host: string;

  try {
    host = new URL(env.url).host;
  } catch {
    return {
      state: "error",
      host: env.url,
      message: "NEXT_PUBLIC_SUPABASE_URL no es una URL válida.",
    };
  }

  try {
    await createClient();

    const response = await fetch(new URL("/auth/v1/health", env.url), {
      headers: {
        apikey: env.anonKey,
        Authorization: `Bearer ${env.anonKey}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        state: "error",
        host,
        message: `Auth respondió ${response.status}. Revisá la URL y la clave anon.`,
      };
    }

    const body = (await response.json()) as { name?: unknown };

    return {
      state: "ok",
      host,
      service: typeof body.name === "string" ? body.name : null,
    };
  } catch (error) {
    return {
      state: "error",
      host,
      message: connectionErrorMessage(error),
    };
  }
}

function connectionErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return "No se pudo contactar a Supabase.";
  }

  if (
    error.message === "fetch failed" ||
    error.message.includes("ECONNREFUSED") ||
    error.message.includes("ENOTFOUND")
  ) {
    return "No se pudo alcanzar el proyecto. Revisá la URL y que Supabase esté en línea.";
  }

  return error.message;
}
