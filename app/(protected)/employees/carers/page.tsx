import Link from "next/link";
import SearchBox from "@/components/ui/SearchBox";
import { prisma } from "@/lib/prisma";
import { isEmployeeActiveToday } from "@/lib/types";
import { ensureEmployeeReferences } from "@/lib/reference";

export default async function CarersListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const qp = await searchParams;
  const q = (qp.q || "").trim();

  const where = {
    type: "carer",
    ...(q
      ? {
          OR: [
            { firstName: { contains: q } },
            { lastName: { contains: q } },
            { email: { contains: q } },
            { referenceId: { contains: q } },
          ],
        }
      : {}),
  } as any;

  const carers = await prisma.employee.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  await ensureEmployeeReferences();

  const jobRoles: { id: string; name: string }[] = await prisma.jobRole.findMany({
    select: { id: true, name: true },
  });

  // defaults required by isEmployeeActiveToday
  const defaultWP = {
    weeksInCycle: 1,
    weeks: [{ days: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] } }],
  };
  const defaultMB = {
    enabled: false,
    windowStart: "12:00",
    windowEnd: "14:00",
    durationMinutes: 30,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Carers</h1>
        <Link
          href="/employees/new?type=carer"
          className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center"
        >
          Add carer
        </Link>
      </div>

      <SearchBox actionHref="/employees/carers" />

      <div className="rounded-2xl border border-black/10 dark:border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-black/[.03] dark:bg-white/[.03]">
            <tr>
              <th className="text-left px-4 py-3">Name</th>
              <th className="text-left px-4 py-3">Ref</th>
              <th className="text-left px-4 py-3">Role</th>
              <th className="text-left px-4 py-3">Start</th>
              <th className="text-left px-4 py-3">End</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {carers.map((e: { id: string; firstName: string; lastName: string; referenceId: string | null; jobRoleId: string | null; startDate: string; endDate: string | null; workingPattern?: any; mealBreak?: any; }) => {
              const role = e.jobRoleId
                ? jobRoles.find((r) => r.id === e.jobRoleId)?.name
                : "—";

              // enrich with defaults so the helper has required fields
              const enriched = {
                ...e,
                workingPattern: (e as any).workingPattern ?? defaultWP,
                mealBreak: (e as any).mealBreak ?? defaultMB,
              };

              const active = isEmployeeActiveToday(enriched as any);

              return (
                <tr
                  key={e.id}
                  className="border-t border-black/10 dark:border-white/10"
                >
                  <td className="px-4 py-3">
                    {e.firstName} {e.lastName}
                  </td>
                  <td className="px-4 py-3">{(e as any).referenceId ?? "—"}</td>
                  <td className="px-4 py-3">{role ?? "—"}</td>
                  <td className="px-4 py-3">{e.startDate}</td>
                  <td className="px-4 py-3">{e.endDate ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-medium ${
                        active
                          ? "bg-green-500/15 text-green-700 dark:text-green-300"
                          : "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/employees/${e.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {carers.length === 0 && (
          <div className="p-6 text-sm text-black/60 dark:text-white/60">
            No carers yet. Use &quot;Add carer&quot; to create one.
          </div>
        )}
      </div>
    </div>
  );
}
