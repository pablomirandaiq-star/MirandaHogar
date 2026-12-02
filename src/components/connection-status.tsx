import type { SupabaseConnectionStatus } from "@/lib/supabase/health";

const toneClass = {
  ok: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  missing: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  error: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
} as const;

export function ConnectionStatus({
  status,
}: {
  status: SupabaseConnectionStatus;
}) {
  if (status.state === "missing-env") {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-950">
        <p
          className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${toneClass.missing}`}
        >
          Faltan variables
        </p>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">
          Supabase todavía no está configurado
        </h2>
        <p className="mt-2 text-stone-600 dark:text-stone-300">
          Copiá <code className="font-mono text-sm">.env.example</code> a{" "}
          <code className="font-mono text-sm">.env.local</code> y completá:
        </p>
        <ul className="mt-4 space-y-2 font-mono text-sm">
          {status.missing.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </section>
    );
  }

  if (status.state === "error") {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-950">
        <p
          className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${toneClass.error}`}
        >
          Sin conexión
        </p>
        <h2 className="mt-4 text-xl font-semibold tracking-tight">
          No se pudo hablar con Supabase
        </h2>
        <p className="mt-2 text-stone-600 dark:text-stone-300">
          {status.message}
        </p>
        <p className="mt-4 font-mono text-sm text-stone-500">{status.host}</p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-950">
      <p
        className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${toneClass.ok}`}
      >
        Conectado
      </p>
      <h2 className="mt-4 text-xl font-semibold tracking-tight">
        Supabase responde
      </h2>
      <p className="mt-2 text-stone-600 dark:text-stone-300">
        El cliente de servidor se creó y Auth respondió
        {status.service ? ` (${status.service})` : ""}.
      </p>
      <p className="mt-4 font-mono text-sm text-stone-500">{status.host}</p>
    </section>
  );
}

export function ConnectionStatusFallback() {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-950">
      <p className="text-sm font-medium text-stone-500">
        Comprobando conexión…
      </p>
      <h2 className="mt-4 text-xl font-semibold tracking-tight">Supabase</h2>
    </section>
  );
}
