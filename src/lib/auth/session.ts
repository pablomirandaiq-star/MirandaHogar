import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export type SessionUser = {
  id: string;
  email: string | null;
  profile: Profile;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  return {
    id: user.id,
    email: user.email ?? null,
    profile,
  };
}

export async function requireUser(
  options?: { role?: UserRole | UserRole[] },
): Promise<SessionUser> {
  const session = await getSessionUser();

  if (!session) {
    redirect("/login");
  }

  if (options?.role) {
    const allowed = Array.isArray(options.role)
      ? options.role
      : [options.role];

    if (!allowed.includes(session.profile.role)) {
      redirect(
        session.profile.role === "administrador"
          ? "/admin/dashboard"
          : "/dashboard",
      );
    }
  }

  return session;
}

export function homePathForRole(role: UserRole): string {
  return role === "administrador" ? "/admin/dashboard" : "/dashboard";
}
