export type EmployeeType = "staff" | "carer";
export type Uuid = string;

export interface TimeRange {
  start: string; // HH:MM 24h
  end: string;   // HH:MM 24h — if end < start, treat as overnight
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sun..6=Sat

export type WeeklyPattern = {
  days: Record<DayOfWeek, TimeRange[]>;
};

export interface WorkingPattern {
  weeksInCycle: number;      // 1..5
  weeks: WeeklyPattern[];    // length === weeksInCycle
}

export interface WorkingPatternVersion {
  validFrom: string;         // YYYY-MM-DD
  validTo?: string;          // YYYY-MM-DD
  pattern: WorkingPattern;
}

export interface MealBreak {
  enabled: boolean;
  windowStart: string;       // HH:MM
  windowEnd: string;         // HH:MM
  durationMinutes: number;   // 0..240
}

export interface Employee {
  id: Uuid;

  /** Optional external reference like "EMP-XXXX". */
  referenceId?: string | null;       // <-- added

  type: EmployeeType;
  firstName: string;
  lastName: string;

  jobRoleId?: Uuid | null;

  /** Allow null/undefined to match DB + UI usage */
  email?: string | null;
  phone?: string | null;

  homeAddress: string;

  startDate: string;          // YYYY-MM-DD
  endDate?: string | null;    // YYYY-MM-DD

  /** Current active pattern (legacy) */
  workingPattern: WorkingPattern;

  /** Historical + upcoming */
  workingPatternHistory?: WorkingPatternVersion[];

  mealBreak: MealBreak;

  createdAt: number;
  updatedAt: number;
}

export interface JobRole {
  id: Uuid;
  name: string;
}

export interface VisitType {
  id: Uuid;
  name: string;
  color?: string;
}

export interface WorkingPatternTemplate {
  id: Uuid;
  name: string;
  pattern: WorkingPattern;
}

export interface AppData {
  employees: Employee[];
  jobRoles: JobRole[];
  visitTypes: VisitType[];
  workingPatternTemplates: WorkingPatternTemplate[];
}

export function createEmptyWeeklyPattern(): WeeklyPattern {
  return {
    days: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
  };
}

export function createDefaultWorkingPattern(weeksInCycle: number = 1): WorkingPattern {
  const clamped = Math.max(1, Math.min(5, weeksInCycle));
  return {
    weeksInCycle: clamped,
    weeks: Array.from({ length: clamped }, () => createEmptyWeeklyPattern()),
  };
}

export function isEmployeeActiveToday(employee: Employee, todayIso?: string): boolean {
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  return employee.startDate <= today && (!employee.endDate || employee.endDate >= today);
}
