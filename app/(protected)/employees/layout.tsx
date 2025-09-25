import Link from "next/link";

export default function EmployeesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-black/10 dark:border-white/10 pb-2">
        <Link href="/employees/staff" className="px-3 py-1.5 rounded-lg hover:bg-black/[.03] dark:hover:bg-white/[.03] text-sm">Staff</Link>
        <Link href="/employees/carers" className="px-3 py-1.5 rounded-lg hover:bg-black/[.03] dark:hover:bg-white/[.03] text-sm">Carers</Link>
      </div>
      {children}
    </div>
  );
}






