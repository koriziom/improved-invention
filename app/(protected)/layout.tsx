import { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";
import CollapsibleNav from "@/components/ui/CollapsibleNav";
import { UnsavedProvider } from "@/components/unsaved/UnsavedProvider";


export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySession(token, getAuthSecret());
  const userEmail = payload?.email ?? "";


  return (
    <UnsavedProvider>
    <div className="min-h-screen grid grid-cols-[260px_1fr]">
      <aside className="h-screen sticky top-0 border-r border-black/10 dark:border-white/10 bg-white/60 dark:bg-black/30 backdrop-blur-xl">
        <div className="px-4 py-5">
          <div className="text-lg font-semibold">Reablement</div>
          <div className="text-xs text-black/60 dark:text-white/60">Services Portal</div>
        </div>
        <nav className="px-2 mt-2 space-y-1">
          <CollapsibleNav label="Dashboard" iconName="dashboard" rootHref="/dashboard" />
          <CollapsibleNav label="Schedule" iconName="calendar" items={[{ href: "/schedule/wall", label: "Wall View" }]} rootHref="/schedule" />
          <CollapsibleNav label="Employees" iconName="employees" items={[{ href: "/employees/staff", label: "Staff" }, { href: "/employees/carers", label: "Carers" }]} rootHref="/employees" />
          <CollapsibleNav label="Clients" iconName="users" rootHref="/clients" />
          <CollapsibleNav label="Settings" iconName="settings" items={[{ href: "/settings/job-roles", label: "Job Roles" }, { href: "/settings/visit-types", label: "Visit Types" }, { href: "/settings/user", label: "User Settings" }]} rootHref="/settings" />
        </nav>
        <form action="/api/logout" method="post" className="px-2 mt-6">
          <button className="w-full h-10 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/[.03] dark:hover:bg-white/[.03] flex items-center gap-2 px-3 text-sm">
            <LogOut className="size-4" />
            <span>Sign out</span>
          </button>
        </form>
      </aside>

      <div className="min-h-screen flex flex-col">
        <header className="h-16 border-b border-black/10 dark:border-white/10 bg-white/60 dark:bg-black/30 backdrop-blur-xl flex items-center justify-between px-6">
        <div className="text-sm">Signed in as {userEmail}</div>
        </header>
        <main className="p-6">{children}</main>
      </div>
    </div>
    </UnsavedProvider>
  );
}