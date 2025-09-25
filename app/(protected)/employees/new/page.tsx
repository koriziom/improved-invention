import EmployeeEditor from "@/components/employee/EmployeeEditor";
import { prisma } from "@/lib/prisma";
import { createNewEmployeeDefaults } from "@/lib/factory";

export default async function NewEmployeePage({ searchParams }: { searchParams: Promise<{ type?: "staff" | "carer" }> }) {
  const qp = await searchParams;
  const type = qp.type === "staff" ? "staff" : "carer";
  const employee = createNewEmployeeDefaults(type);
  const jobRoles = await prisma.jobRole.findMany({ select: { id: true, name: true } });
  return <EmployeeEditor initial={employee as any} jobRoles={jobRoles as any} isNew />;
}


