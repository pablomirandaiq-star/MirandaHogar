"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Package,
  Users,
} from "lucide-react";

import { cn } from "@/lib/cn";
import type { UserRole } from "@/types/database";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

export function AppNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const isAdmin = role === "administrador";

  const items: NavItem[] = isAdmin
    ? [
        { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/presupuestos", label: "Presupuestos", icon: ClipboardList },
        { href: "/productos", label: "Productos", icon: Package },
        { href: "/calendario", label: "Calendario", icon: CalendarDays },
        { href: "/admin/usuarios", label: "Usuarios", icon: Users },
      ]
    : [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/presupuestos", label: "Presupuestos", icon: ClipboardList },
        { href: "/productos", label: "Productos", icon: Package },
        { href: "/calendario", label: "Calendario", icon: CalendarDays },
      ];

  return (
    <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2">
      {items.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition",
              active
                ? "bg-brand-gradient text-white shadow-sm"
                : "text-slate-600 hover:bg-celeste-claro",
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
