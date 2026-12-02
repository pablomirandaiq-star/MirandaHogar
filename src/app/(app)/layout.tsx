import { AppShell } from "@/components/layout/app-shell";
import { requireUser } from "@/lib/auth/session";

// Lee cookies/sesión: no puede formar parte del shell estático de Cache Components.
export const instant = false;

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireUser();

  return <AppShell profile={session.profile}>{children}</AppShell>;
}
