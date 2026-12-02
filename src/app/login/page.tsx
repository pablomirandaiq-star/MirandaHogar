import { LoginForm } from "@/components/auth/login-form";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-[radial-gradient(circle_at_top,_#e0f2fe,_#ffffff_55%)] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-8 flex flex-col items-center text-center">
          {/* placeholder de marca: reemplazar public/brand/logo.svg */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo.svg"
            alt="Miranda Hogar"
            width={180}
            height={45}
          />
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">
            Ingresar
          </h1>
          <p className="mt-2 text-sm text-muted">
            Gestión de presupuestos y agenda de ventas.
          </p>
        </div>
        <LoginForm errorFromQuery={params.error} />
      </div>
    </main>
  );
}
