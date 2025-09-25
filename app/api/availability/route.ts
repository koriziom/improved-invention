// app/api/availability/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { selectPatternForDate, rangesForDate } from "@/lib/availability";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

/**
 * Returns: [{ id, firstName, lastName, type, ranges: [{start,end}] }]
 * Ranges are the availability blocks for the requested calendar date.
 */
export async function GET(req: NextRequest) {
  try {
    const c = await cookies();
    const token = c.get(SESSION_COOKIE_NAME)?.value;
    if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const url = new URL(req.url);
    const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);

    // Employees active on this date
    const employees: { id: string; firstName: string; lastName: string; type: string }[] = await prisma.employee.findMany({
      where: {
        startDate: { lte: date },
        OR: [{ endDate: null }, { endDate: { gte: date } }],
      },
      select: { id: true, firstName: true, lastName: true, type: true },
      orderBy: { createdAt: "desc" },
    });

    if (employees.length === 0) {
      return NextResponse.json([]);
    }

    const empIds = employees.map((e) => e.id);

    // ⬇️ Batch fetch ALL pattern versions for these employees
    // NOTE: If your Prisma model name is different, change `workingPatternVersion`
    // to match your generated client (e.g. `employeePatternVersion`).
    const versions = await prisma.workingPatternVersion.findMany({
      where: { employeeId: { in: empIds } },
      select: {
        employeeId: true,
        validFrom: true,
        validTo: true,
        pattern: true,
      },
      orderBy: [{ employeeId: "asc" }, { validFrom: "asc" }],
    });

    // Group versions per employee
    const byEmp: Record<
      string,
      Array<{ validFrom: string; validTo: string; pattern: any }>
    > = {};
    for (const v of versions) {
      (byEmp[v.employeeId] ||= []).push({
        validFrom: v.validFrom,
        validTo: v.validTo,
        pattern: v.pattern as any,
      });
    }

    // Pick the version that covers the date and materialize the HH:mm ranges
    const rows = employees.map((e) => {
      const sel = selectPatternForDate(byEmp[e.id] || [], undefined, date);
      const ranges = sel ? rangesForDate(sel.pattern, date, sel.anchorIso) : [];
      return {
        id: e.id,
        firstName: e.firstName,
        lastName: e.lastName,
        type: e.type as "carer" | "staff",
        ranges,
      };
    });

    return NextResponse.json(rows);
  } catch (err) {
    console.error("GET /api/availability failed:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
