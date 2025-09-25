import { prisma } from "@/lib/prisma";
import JobRolesClient from "@/components/settings/JobRolesClient";

export default async function JobRolesPage() {
  const roles = await prisma.jobRole.findMany({ orderBy: { name: "asc" } });
  return <JobRolesClient initial={roles as any} />;
}


