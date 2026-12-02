import { Suspense } from "react";

import {
  ConnectionStatus,
  ConnectionStatusFallback,
} from "@/components/connection-status";
import { checkSupabaseConnection } from "@/lib/supabase/health";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-stone-500 uppercase">
          Miranda Hogar
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-stone-950 dark:text-stone-50">
          Base del proyecto
        </h1>
        <p className="max-w-prose text-lg leading-8 text-stone-600 dark:text-stone-300">
          Next.js, TypeScript y Tailwind en el front. Supabase para la base de
          datos y la autenticación.
        </p>
      </header>
      <Suspense fallback={<ConnectionStatusFallback />}>
        <ConnectionPanel />
      </Suspense>
    </main>
  );
}

async function ConnectionPanel() {
  const status = await checkSupabaseConnection();

  return <ConnectionStatus status={status} />;
}
