import Link from "next/link";
import SearchBox from "@/components/ui/SearchBox";
import { prisma } from "@/lib/prisma";
import { ensureClientReferences } from "@/lib/reference";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const qp = await searchParams;
  const q = (qp.q || "").trim();
  const where = q
    ? {
        OR: [
          { firstName: { contains: q } },
          { lastName: { contains: q } },
          { email: { contains: q } },
          { referenceId: { contains: q } },
        ],
      } as any
    : {};
  // Ensure any existing records without referenceId get one
  const clients = await prisma.client.findMany({ where, orderBy: { createdAt: "desc" } });
  await ensureClientReferences();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Clients</h1>
        <Link href="/clients/new" className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center">Add client</Link>
      </div>

      <SearchBox actionHref="/clients" />

      <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/[.03] dark:bg-white/[.03]">
            <tr>
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Ref</th>
              <th className="text-left px-4 py-3">Start</th>
              <th className="text-left px-4 py-3">End</th>
              <th className="text-left px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c: { id: string; firstName: string; lastName: string; referenceId: string | null; startDate: string; endDate: string | null; }) => (
              <tr key={c.id} className="border-t border-black/10 dark:border-white/10">
                <td className="px-4 py-3">{c.firstName} {c.lastName}</td>
                <td className="px-4 py-3">{c.referenceId ?? "—"}</td>
                <td className="px-4 py-3">{c.startDate}</td>
                <td className="px-4 py-3">{c.endDate ?? "—"}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/clients/${c.id}`} className="text-blue-600 hover:underline">Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {clients.length === 0 && (
          <div className="p-6 text-sm text-black/60 dark:text-white/60">No clients found.</div>
        )}
      </div>
    </div>
  );
}




