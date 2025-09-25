import VisitTypesClient from "@/components/settings/VisitTypesClient";
import { prisma } from "@/lib/prisma";

export default async function VisitTypesPage() {
  const types = await prisma.visitType.findMany({ orderBy: { name: "asc" } });
  return <VisitTypesClient initial={types as any} />;
}


