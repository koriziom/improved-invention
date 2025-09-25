import EmployeeEditor from "@/components/employee/EmployeeEditor";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

type Params = { params: Promise<{ id: string }> };

export default async function EditEmployeePage({ params }: Params) {
  const { id } = await params;

  // run queries in parallel
  const [employee, jobRoles] = await Promise.all([
    prisma.employee.findUnique({ where: { id } }),
    prisma.jobRole.findMany({ select: { id: true, name: true } }),
  ]);

  if (!employee) {
    // or return <div className="text-sm text-red-600 dark:text-red-400">Employee not found.</div>;
    notFound();
  }

  // defaults derived AFTER casting to any
  const wp =
    (employee as any).workingPattern ??
    {
      weeksInCycle: 1,
      weeks: [{ days: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] } }],
    };

  const mb =
    (employee as any).mealBreak ??
    { enabled: false, windowStart: "12:00", windowEnd: "14:00", durationMinutes: 30 };

  const initial = {
    ...employee,
    workingPattern: wp,
    mealBreak: mb,
    workingPatternHistory: [] as any[],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    email: employee.email ?? "",
    phone: employee.phone ?? "",
  };

  return <EmployeeEditor initial={initial as any} jobRoles={jobRoles as any} />;
}
