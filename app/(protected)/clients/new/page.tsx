import ClientEditor from "@/components/clients/ClientEditor";

export default async function NewClientPage() {
  const today = new Date().toISOString().slice(0, 10);
  const initial = {
    id: crypto.randomUUID(),
    referenceId: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    homeAddress: "",
    startDate: today,
    endDate: "",
  } as any;
  return <ClientEditor initial={initial} isNew />;
}


