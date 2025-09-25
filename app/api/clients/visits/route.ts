import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

function parseUtc(dateIso: string): Date {
  // Ensure UTC date to avoid TZ drift
  return new Date(dateIso + "T00:00:00Z");
}

function utcDayOfWeek(dateIso: string): number {
  return parseUtc(dateIso).getUTCDay(); // 0..6 (Sun..Sat)
}

function weeksBetweenUtc(fromIso: string, toIso: string): number {
  const a = parseUtc(fromIso).getTime();
  const b = parseUtc(toIso).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return -1;
  const diffDays = Math.floor((b - a) / 86_400_000);
  return Math.floor(diffDays / 7);
}

function addMinutes(hhmm: string, add: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  let total = (h || 0) * 60 + (m || 0) + (add || 0);
  total = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function safeDays(v: unknown): number[] {
  if (Array.isArray(v)) {
    return (v as unknown[])
      .map((x) => Number(x))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  }
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) {
        return parsed
          .map((x) => Number(x))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
      }
    } catch {}
  }
  return [];
}

export async function GET(req: NextRequest) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const { searchParams } = new URL(req.url);
    const dateIso = (searchParams.get("date") || new Date().toISOString().slice(0, 10)).trim();

    if (!isoDate.test(dateIso)) {
      return NextResponse.json({ error: "bad_date" }, { status: 400 });
    }

    const day = utcDayOfWeek(dateIso); // 0..6

    // Range & archive filter is done in SQL; day-of-week & cycling done in JS.
    const visits = await prisma.clientVisit.findMany({
      where: {
        archivedAt: null,
        validFrom: { lte: dateIso },
        OR: [{ validTo: null }, { validTo: { gte: dateIso } }],
      },
      include: {
        client: { select: { id: true, firstName: true, lastName: true } },
        visitType: { select: { id: true, name: true, color: true } },
      },
      orderBy: [{ validFrom: "asc" }, { createdAt: "asc" }],
    });

    const rows = [];
    for (const v of visits) {
      const days = safeDays(v.daysOfWeek as unknown);
      if (!days.includes(day)) continue;

      const repeatEveryWeeks = (v as any).repeatEveryWeeks ?? 1;
      const anchor = (typeof (v as any).repeatAnchor === "string" && isoDate.test((v as any).repeatAnchor))
        ? (v as any).repeatAnchor
        : v.validFrom;

      const w = weeksBetweenUtc(anchor, dateIso);
      if (w < 0) continue;
      if (repeatEveryWeeks > 1 && (w % repeatEveryWeeks) !== 0) continue;

      rows.push({
        id: v.id,
        clientId: v.clientId,
        clientName: `${v.client.firstName} ${v.client.lastName}`,
        visitTypeId: v.visitTypeId,
        visitTypeName: v.visitType?.name ?? null,
        visitTypeColor: v.visitType?.color ?? null,
        windowStart: v.windowStart,
        windowEnd: v.windowEnd,
        durationMinutes: v.durationMinutes,
        // legacy/compat fields used by the wall:
        startForRendering: v.windowStart,
        endForRendering: addMinutes(v.windowStart, v.durationMinutes),
        frequencyPerWeek: repeatEveryWeeks,
        validFrom: v.validFrom,
        validTo: (v as any).validTo ?? null,
      });
    }

    return NextResponse.json(rows);
  } catch (err: any) {
    return NextResponse.json(
      { error: "internal_error", message: String(err?.message || err) },
      { status: 500 }
    );
  }
}
