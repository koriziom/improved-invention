import { prisma } from "@/lib/prisma";

function pad4(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(4, "0");
}

function toNumericReference(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? Math.floor(num) : null;
}

export async function nextEmployeeReference(): Promise<string> {
  const rows: { referenceId: string | null }[] = await prisma.employee.findMany({
    select: { referenceId: true },
  });

  const used = new Set<number>();
  for (const row of rows) {
    const numeric = toNumericReference(row.referenceId);
    if (numeric !== null) used.add(numeric);
  }

  let candidate = 1;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return pad4(candidate);
}

export async function nextClientReference(): Promise<string> {
  const rows: { referenceId: string | null }[] = await prisma.client.findMany({
    select: { referenceId: true },
  });

  const used = new Set<number>();
  for (const row of rows) {
    const numeric = toNumericReference(row.referenceId);
    if (numeric !== null) used.add(numeric);
  }

  let candidate = 1;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return pad4(candidate);
}

export async function ensureEmployeeReferences(): Promise<void> {
  const rows: { id: string; referenceId: string | null }[] = await prisma.employee.findMany({
    select: { id: true, referenceId: true },
  });

  const used = new Set<number>();
  for (const row of rows) {
    const numeric = toNumericReference(row.referenceId);
    if (numeric !== null) used.add(numeric);
  }

  let counter = 1;
  const next = () => {
    while (used.has(counter)) {
      counter += 1;
    }
    const value = counter;
    used.add(value);
    counter += 1;
    return pad4(value);
  };

  const missing = rows.filter((row) => !row.referenceId || !row.referenceId.trim());
  for (const row of missing) {
    await prisma.employee.update({ where: { id: row.id }, data: { referenceId: next() } });
  }
}

export async function ensureClientReferences(): Promise<void> {
  const rows: { id: string; referenceId: string | null }[] = await prisma.client.findMany({
    select: { id: true, referenceId: true },
  });

  const used = new Set<number>();
  for (const row of rows) {
    const numeric = toNumericReference(row.referenceId);
    if (numeric !== null) used.add(numeric);
  }

  let counter = 1;
  const next = () => {
    while (used.has(counter)) {
      counter += 1;
    }
    const value = counter;
    used.add(value);
    counter += 1;
    return pad4(value);
  };

  const missing = rows.filter((row) => !row.referenceId || !row.referenceId.trim());
  for (const row of missing) {
    await prisma.client.update({ where: { id: row.id }, data: { referenceId: next() } });
  }
}

