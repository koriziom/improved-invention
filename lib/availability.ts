// lib/availability.ts
import { WorkingPattern } from "@/lib/types";

// Plain day range with "HH:mm" times
export type DayRange = { start: string; end: string };

type PatternVersion = {
  validFrom: string;           // "YYYY-MM-DD"
  validTo?: string | null;     // "YYYY-MM-DD" | null/undefined = open
  pattern: WorkingPattern;
};

/** Parse "YYYY-MM-DD" into a UTC date (avoid TZ drift/DST). */
function parseISODate(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day, 0, 0, 0, 0));
}

/** Minutes from "HH:mm". */
function toMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function fromMin(n: number): string {
  const h = Math.floor(n / 60) % 24;
  const m = n % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

/**
 * Pick the working pattern version that covers the given date.
 * Anchor the cycle to that version's validFrom.
 */
export function selectPatternForDate(
  versions: PatternVersion[] | undefined,
  fallbackPattern: WorkingPattern | undefined,
  dateIso: string,
): { pattern: WorkingPattern; anchorIso: string } | null {
  const d = parseISODate(dateIso);
  let chosen: PatternVersion | null = null;

  // Prefer the version that covers dateIso
  for (const v of versions ?? []) {
    const a = parseISODate(v.validFrom);
    const b = v.validTo ? parseISODate(v.validTo) : null;
    const inRange = (a.getTime() <= d.getTime()) && (b ? d.getTime() <= b.getTime() : true);
    if (inRange) {
      chosen = v;
      break;
    }
  }

  if (chosen) return { pattern: chosen.pattern, anchorIso: chosen.validFrom };

  // No covering version: use the last past version if any
  if ((versions ?? []).length > 0) {
    const past = [...(versions as PatternVersion[])].filter(v => parseISODate(v.validFrom).getTime() <= d.getTime());
    if (past.length > 0) {
      past.sort((a, b) => parseISODate(b.validFrom).getTime() - parseISODate(a.validFrom).getTime());
      const pick = past[0];
      return { pattern: pick.pattern, anchorIso: pick.validFrom };
    }
  }

  // Fall back to employee.current pattern if provided
  if (fallbackPattern) {
    // Use the date itself as an anchor so the week index is deterministic
    return { pattern: fallbackPattern, anchorIso: dateIso };
  }

  return null;
}

/** Compute which week of the cycle applies to dateIso, anchored at anchorIso (version.validFrom). */
export function weekIndexForDate(pattern: WorkingPattern, anchorIso: string, dateIso: string): number {
  const a = parseISODate(anchorIso);
  const d = parseISODate(dateIso);
  const days = Math.floor((d.getTime() - a.getTime()) / 86_400_000); // 24*60*60*1000
  const weeks = Math.floor(days / 7);
  const n = pattern.weeksInCycle || 1;
  const idx = ((weeks % n) + n) % n; // safe modulo
  return idx;
}

/**
 * Materialize "HH:mm" ranges for a specific calendar day (Sunday=0..Saturday=6).
 * Includes spillover from the previous day's ranges that cross midnight.
 */
export function rangesForDate(pattern: WorkingPattern, dateIso: string, anchorIso: string): DayRange[] {
  const idx = weekIndexForDate(pattern, anchorIso, dateIso);
  const week = pattern.weeks[idx];

  // getUTCDay → Sunday=0..Saturday=6, matches your stored keys (0=Sun)
  const day = parseISODate(dateIso).getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const prev = ((day + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;

  const today = ((week?.days as any)?.[day] ?? []) as DayRange[];
  const prevDay = ((week?.days as any)?.[prev] ?? []) as DayRange[];

  const out: DayRange[] = [];

  // Same-day ranges
  for (const r of today) out.push({ start: r.start, end: r.end });

  // Spillover from previous day's wrap-around (end < start)
  for (const r of prevDay) {
    if (toMin(r.end) < toMin(r.start)) {
      out.push({ start: "00:00", end: r.end });
    }
  }

  // Normalize/merge
  const segs: Array<[number, number]> = [];
  for (const r of out) {
    const s = toMin(r.start);
    const e = toMin(r.end);
    if (s === e) continue; // ignore zero-length
    if (e > s) segs.push([s, e]);
    else {
      // A wrap entirely within the same logical "day" shouldn't happen here,
      // but guard anyway by splitting into [0,e] and [s,1440].
      segs.push([0, e]);
      segs.push([s, 1440]);
    }
  }
  segs.sort((a, b) => a[0] - b[0]);

  const merged: Array<[number, number]> = [];
  for (const cur of segs) {
    if (merged.length === 0 || cur[0] > merged[merged.length - 1][1]) merged.push([...cur]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], cur[1]);
  }

  return merged.map(([s, e]) => ({ start: fromMin(s), end: fromMin(e % 1440) }));
}
