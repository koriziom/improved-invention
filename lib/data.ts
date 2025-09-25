import "server-only";
import { AppData, Employee, JobRole, VisitType, Uuid, WorkingPatternTemplate } from "@/lib/types";
import { cookies } from "next/headers";

export const STORAGE_COOKIE = "reablement_data";

async function readAppData(): Promise<AppData> {
  const cookieStore = await cookies();
  const value = cookieStore.get(STORAGE_COOKIE)?.value;
  if (!value) return createInitialData();
  try {
    const parsed = JSON.parse(value) as Partial<AppData>;
    return withDefaults(parsed);
  } catch {
    return createInitialData();
  }
}

async function writeAppData(data: AppData): Promise<void> {
  // Store small demo data in a cookie for now (stateless demo). Replace with DB later.
  // Limit size; for real app switch to DB.
  const str = JSON.stringify(data);
  const cookieStore = await cookies();
  cookieStore.set({
    name: STORAGE_COOKIE,
    value: str,
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getAppData(): Promise<AppData> {
  return readAppData();
}

export async function upsertEmployee(input: Omit<Employee, "createdAt" | "updatedAt"> & Partial<Pick<Employee, "createdAt">>): Promise<Employee> {
  const data = await readAppData();
  const now = Date.now();
  const existsIndex = data.employees.findIndex((e) => e.id === input.id);
  const record: Employee = {
    ...input,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  } as Employee;
  if (existsIndex >= 0) {
    data.employees.splice(existsIndex, 1, record);
  } else {
    data.employees.push(record);
  }
  await writeAppData(data);
  return record;
}

export async function deleteEmployee(id: Uuid): Promise<void> {
  const data = await readAppData();
  const idx = data.employees.findIndex((e) => e.id === id);
  if (idx >= 0) {
    data.employees.splice(idx, 1);
    await writeAppData(data);
  }
}

export async function upsertJobRole(role: JobRole): Promise<JobRole> {
  const data = await readAppData();
  const idx = data.jobRoles.findIndex((r) => r.id === role.id);
  if (idx >= 0) data.jobRoles.splice(idx, 1, role); else data.jobRoles.push(role);
  await writeAppData(data);
  return role;
}

export async function deleteJobRole(id: Uuid): Promise<void> {
  const data = await readAppData();
  const idx = data.jobRoles.findIndex((r) => r.id === id);
  if (idx >= 0) {
    data.jobRoles.splice(idx, 1);
    await writeAppData(data);
  }
}

export async function upsertVisitType(v: VisitType): Promise<VisitType> {
  const data = await readAppData();
  const idx = data.visitTypes.findIndex((x) => x.id === v.id);
  if (idx >= 0) data.visitTypes.splice(idx, 1, v); else data.visitTypes.push(v);
  await writeAppData(data);
  return v;
}

export async function deleteVisitType(id: Uuid): Promise<void> {
  const data = await readAppData();
  const idx = data.visitTypes.findIndex((x) => x.id === id);
  if (idx >= 0) {
    data.visitTypes.splice(idx, 1);
    await writeAppData(data);
  }
}

export async function saveWorkingPatternTemplate(t: WorkingPatternTemplate): Promise<WorkingPatternTemplate> {
  const data = await readAppData();
  const idx = data.workingPatternTemplates.findIndex((x) => x.id === t.id);
  if (idx >= 0) data.workingPatternTemplates.splice(idx, 1, t); else data.workingPatternTemplates.push(t);
  await writeAppData(data);
  return t;
}

export async function deleteWorkingPatternTemplate(id: Uuid): Promise<void> {
  const data = await readAppData();
  const idx = data.workingPatternTemplates.findIndex((x) => x.id === id);
  if (idx >= 0) {
    data.workingPatternTemplates.splice(idx, 1);
    await writeAppData(data);
  }
}

function createInitialData(): AppData {
  return withDefaults({
    employees: [],
    jobRoles: [
      { id: "role-admin", name: "Admin" },
      { id: "role-coordinator", name: "Coordinator" },
      { id: "role-officer", name: "Officer" },
      { id: "role-carer", name: "Carer" },
    ],
    visitTypes: [
      { id: "visit-personal-care", name: "Personal Care", color: "#2f80ed" },
      { id: "visit-medication", name: "Medication Support", color: "#27ae60" },
    ],
    workingPatternTemplates: [],
  });
}

function withDefaults(data: Partial<AppData>): AppData {
  return {
    employees: data.employees ?? [],
    jobRoles: data.jobRoles ?? [],
    visitTypes: data.visitTypes ?? [],
    workingPatternTemplates: data.workingPatternTemplates ?? [],
  } as AppData;
}

// moved to lib/factory.ts


