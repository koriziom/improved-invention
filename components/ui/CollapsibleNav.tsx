"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { LayoutDashboard, CalendarDays, Users, Settings, User2 } from "lucide-react";
import { useUnsaved } from "@/components/unsaved/UnsavedProvider";
import { usePathname, useRouter } from "next/navigation";

type IconName = "dashboard" | "calendar" | "employees" | "users" | "settings";

function getIcon(name: IconName) {
  switch (name) {
    case "dashboard": return LayoutDashboard;
    case "calendar": return CalendarDays;
    case "employees": return User2;
    case "users": return Users;
    case "settings": return Settings;
    default: return LayoutDashboard;
  }
}

export default function CollapsibleNav({ label, iconName, items, rootHref, defaultOpen = false }: { label: string; iconName: IconName; items?: { href: string; label: string }[]; rootHref?: string; defaultOpen?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const Icon = getIcon(iconName);

  const isActiveGroup = useMemo(() => {
    if (!pathname) return false;
    const startsWith = (href?: string) => Boolean(href && (pathname === href || pathname.startsWith(href + "/")));
    if (startsWith(rootHref)) return true;
    if (items && items.some((it) => startsWith(it.href))) return true;
    return false;
  }, [pathname, rootHref, items]);

  useEffect(() => {
    if (isActiveGroup) setOpen(true);
  }, [isActiveGroup]);

  if (!items || items.length === 0) {
    return (
      <GuardedLink href={rootHref || "#"}>
        <Icon className="size-4 text-black/60 dark:text-white/60 group-hover:text-black dark:group-hover:text-white" />
        <span className="text-[0.95rem] font-medium">{label}</span>
      </GuardedLink>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-black/[.03] dark:hover:bg-white/[.03] ${isActiveGroup ? "bg-black/[.06] dark:bg-white/[.06] text-black dark:text-white" : "text-black/70 dark:text-white/70"}`}
      >
        <Icon className="size-4" />
        <span className="flex-1 text-left text-[0.95rem] font-medium">{label}</span>
        <span className="text-xs">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="ml-7 space-y-1">
          {items.map((it) => (
            <GuardedLink key={it.href} href={it.href}>
              <span className="text-sm">{it.label}</span>
            </GuardedLink>
          ))}
        </div>
      )}
    </div>
  );
}

function GuardedLink({ href, children }: { href: string; children: React.ReactNode }) {
  const { unsaved, setUnsaved } = useUnsaved();
  const router = useRouter();
  const pathname = usePathname();
  const isActive = Boolean(pathname && (pathname === href || pathname.startsWith(href + "/")));
  function onClick(e: React.MouseEvent) {
    if (unsaved && !confirm("You have unsaved changes. Leave without saving?")) {
      e.preventDefault();
      return;
    }
    setUnsaved(false);
    e.preventDefault();
    router.push(href);
  }
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`group flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-black/[.03] dark:hover:bg-white/[.03] ${isActive ? "bg-black/[.06] dark:bg-white/[.06] text-black dark:text-white" : "text-black/70 dark:text-white/70"}`}
    >
      {children}
    </Link>
  );
}


