import { prisma } from "@/lib/prisma";
import { getAppData } from "@/lib/data";

export async function seedFromCookieOnce() {
  const already = await prisma.jobRole.findFirst();
  if (already) return; // assume seeded

  const data = await getAppData();
  // roles
  for (const r of data.jobRoles) {
    await prisma.jobRole.create({ data: { id: r.id, name: r.name } });
  }
  // visit types
  for (const v of data.visitTypes) {
    await prisma.visitType.create({ data: { id: v.id, name: v.name, color: v.color || null } });
  }
  // employees
  for (const e of data.employees) {
    await prisma.employee.create({
      data: {
        id: e.id,
        type: e.type,
        firstName: e.firstName,
        lastName: e.lastName,
        email: e.email || "",
        phone: e.phone || null,
        homeAddress: e.homeAddress,
        startDate: e.startDate,
        endDate: e.endDate || null,
        jobRoleId: e.jobRoleId || null,
      },
    });
    // versions
    const versions = e.workingPatternHistory || [];
    for (const v of versions) {
      await prisma.workingPatternVersion.create({
        data: {
          validFrom: v.validFrom,
          validTo: v.validTo || "9999-12-31",
          pattern: v.pattern as any,
          employeeId: e.id,
        },
      });
    }
  }
}





