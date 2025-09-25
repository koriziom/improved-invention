import ClientEditor from "@/components/clients/ClientEditor";
import { prisma } from "@/lib/prisma";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) return null;
  return <ClientEditor initial={client as any} />;
}


