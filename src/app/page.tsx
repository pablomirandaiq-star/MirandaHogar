import { redirect } from "next/navigation";

import { getSessionUser, homePathForRole } from "@/lib/auth/session";

export const instant = false;

export default async function HomePage() {
  const session = await getSessionUser();
  redirect(session ? homePathForRole(session.profile.role) : "/login");
}
