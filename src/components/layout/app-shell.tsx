import Link from "next/link";
import { LogOut } from "lucide-react";

import { AppNav } from "@/components/layout/app-nav";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/types/database";

export function AppShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const isAdmin = profile.role === "administrador";

  return (
    <div className="min-h-full bg-[linear-gradient(180deg,#f8fbff_0%,#ffffff_30%)]">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href={isAdmin ? "/admin/dashboard" : "/dashboard"}
            className="shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo.svg"
              alt="Miranda Hogar"
              width={150}
              height={38}
            />
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-medium">{profile.full_name}</p>
              <p className="truncate text-xs capitalize text-muted">
                {profile.role}
              </p>
            </div>
            <form action={logoutAction}>
              <Button variant="secondary" size="sm" type="submit">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </Button>
            </form>
          </div>
        </div>
        <AppNav role={profile.role} />
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</div>
    </div>
  );
}
