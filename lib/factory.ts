import { Employee, createDefaultWorkingPattern } from "@/lib/types";
import { nanoid } from "nanoid";

/** UUID that works in Node/Web without importing Node 'crypto' into Edge. */
function genId(): string {
  const c: any = (globalThis as any).crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  // Fallback
  return nanoid(21);
}

export function createNewEmployeeDefaults(type: "staff" | "carer"): Employee {
  const today = new Date().toISOString().slice(0, 10);

  return {
    id: genId(),
    referenceId: `EMP-${nanoid(8)}`,
    type,
    firstName: "",
    lastName: "",
    jobRoleId: null,
    email: null,
    phone: null,
    homeAddress: "",
    startDate: today,
    endDate: null,
    workingPattern: createDefaultWorkingPattern(1),
    mealBreak: { enabled: false, windowStart: "12:00", windowEnd: "14:00", durationMinutes: 30 },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
