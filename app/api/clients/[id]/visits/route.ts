// app/api/clients/[id]/visits/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

type Body = {
  id?: string;
  visitTypeId?: string;
  windowStart?: string;          // "HH:MM"
  windowEnd?: string;            // "HH:MM"
  durationMinutes?: number | string;
  repeatEveryWeeks?: number | string;
  frequencyPerWeek?: number | string; // legacy alias
  daysOfWeek?: number[] | string[];
  validFrom?: string;                 // "YYYY-MM-DD"
  validTo?: string | null;            // "YYYY-MM-DD" | null
  archivedAt?: string | null;         // legacy alias for end date
  repeatAnchor?: string;              // "YYYY-MM-DD"
};

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const isoTime = /^\d{2}:\d{2}$/;

const normDays = (v: unknown): number[] => {
  if (Array.isArray(v)) {
    return (v as unknown[])
      .map((x) => Number(x))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  }
  return [];
};

const toInt = (v: unknown, def: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : def;
};

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: clientId } = await ctx.params;

  const rows = await prisma.clientVisit.findMany({
    where: { clientId },
    orderBy: [{ validFrom: "asc" }, { createdAt: "asc" }],
  });

  const out = rows.map((v: any) => ({
    ...v,
    frequencyPerWeek: (v as any).repeatEveryWeeks, // legacy alias for UI
    daysOfWeek: (v.daysOfWeek as unknown as number[]) ?? [],
  }));

  return NextResponse.json(out);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: clientId } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as Body;

  const visitTypeId = String(b.visitTypeId || "").trim();
  if (!visitTypeId) {
    return NextResponse.json(
      { error: "validation_failed", issues: [{ path: ["visitTypeId"], message: "Required" }] },
      { status: 400 }
    );
  }

  const windowStart = String(b.windowStart || "00:00");
  const windowEnd = String(b.windowEnd || "23:59");
  if (!isoTime.test(windowStart) || !isoTime.test(windowEnd)) {
    return NextResponse.json(
      { error: "validation_failed", issues: [{ path: ["windowStart/windowEnd"], message: "Bad time" }] },
      { status: 400 }
    );
  }

  const durationMinutes = toInt(b.durationMinutes, 30);
  const repeatEveryWeeks = toInt(b.repeatEveryWeeks ?? b.frequencyPerWeek, 1);
  const daysOfWeek = normDays(b.daysOfWeek);
  if (!daysOfWeek.length) {
    return NextResponse.json(
      { error: "validation_failed", issues: [{ path: ["daysOfWeek"], message: "Select at least one day" }] },
      { status: 400 }
    );
  }

  const validFrom = (b.validFrom && isoDate.test(b.validFrom))
    ? b.validFrom
    : new Date().toISOString().slice(0, 10);

  const validTo =
    b.validTo === null ? null : (b.validTo && isoDate.test(b.validTo) ? b.validTo : undefined);

  const computedAnchor =
    b.repeatAnchor && isoDate.test(b.repeatAnchor) ? b.repeatAnchor : validFrom;

  // Create first (without repeatAnchor for stale Prisma type safety), then update repeatAnchor.
  const saved = await prisma.$transaction(async (tx: any) => {
    const created = await tx.clientVisit.create({
      data: {
        clientId,
        visitTypeId,
        windowStart,
        windowEnd,
        durationMinutes,
        repeatEveryWeeks,
        daysOfWeek,
        validFrom,
        ...(validTo !== undefined ? { validTo } : {}),
        archivedAt: validTo ?? null, // keep legacy mirror
      },
    });

    await tx.clientVisit.update({
      where: { id: created.id },
      data: { repeatAnchor: computedAnchor } as any, // tolerate stale Prisma client
    });

    return tx.clientVisit.findUnique({ where: { id: created.id } });
  });

  return NextResponse.json({ ...saved, frequencyPerWeek: (saved as any)?.repeatEveryWeeks });
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: clientId } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as Body;

  const id = String(b.id || "");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const data: any = {};
  if (b.visitTypeId) data.visitTypeId = String(b.visitTypeId);
  if (b.windowStart) {
    if (!isoTime.test(b.windowStart)) {
      return NextResponse.json(
        { error: "validation_failed", issues: [{ path: ["windowStart"], message: "Bad time" }] },
        { status: 400 }
      );
    }
    data.windowStart = b.windowStart;
  }
  if (b.windowEnd) {
    if (!isoTime.test(b.windowEnd)) {
      return NextResponse.json(
        { error: "validation_failed", issues: [{ path: ["windowEnd"], message: "Bad time" }] },
        { status: 400 }
      );
    }
    data.windowEnd = b.windowEnd;
  }
  if (b.durationMinutes !== undefined) data.durationMinutes = toInt(b.durationMinutes, 30);
  if (b.repeatEveryWeeks !== undefined || b.frequencyPerWeek !== undefined) {
    data.repeatEveryWeeks = toInt(b.repeatEveryWeeks ?? b.frequencyPerWeek, 1);
  }
  if (b.repeatAnchor !== undefined) {
    if (b.repeatAnchor && !isoDate.test(b.repeatAnchor)) {
      return NextResponse.json(
        { error: "validation_failed", issues: [{ path: ["repeatAnchor"], message: "Bad date" }] },
        { status: 400 }
      );
    }
    data.repeatAnchor = b.repeatAnchor || undefined;
  }
  if (b.daysOfWeek !== undefined) data.daysOfWeek = normDays(b.daysOfWeek);
  if (b.validFrom !== undefined) {
    if (b.validFrom && !isoDate.test(b.validFrom)) {
      return NextResponse.json(
        { error: "validation_failed", issues: [{ path: ["validFrom"], message: "Bad date" }] },
        { status: 400 }
      );
    }
    data.validFrom = b.validFrom || undefined;
  }

  // archive/end date: accept either validTo or archivedAt; set both to keep legacy UI happy
  const archivedAt =
    b.archivedAt == null || String(b.archivedAt).trim() === ""
      ? null
      : isoDate.test(String(b.archivedAt))
        ? String(b.archivedAt)
        : null;

  const validTo =
    b.validTo !== undefined
      ? b.validTo === null
        ? null
        : isoDate.test(String(b.validTo))
          ? String(b.validTo)
          : null
      : archivedAt ?? null;

  if (validTo !== undefined) data.validTo = validTo;
  if (archivedAt !== undefined) data.archivedAt = archivedAt;

  const row = await prisma.clientVisit.update({
    where: { id, clientId }, // ensure ownership
    data,
  });

  return NextResponse.json({ ...row, frequencyPerWeek: (row as any).repeatEveryWeeks });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: clientId } = await ctx.params;

  const url = new URL(req.url);
  const visitId = url.searchParams.get("visitId");
  if (!visitId) return NextResponse.json({ error: "missing_visitId" }, { status: 400 });

  await prisma.clientVisit.delete({ where: { id: visitId, clientId } });
  return NextResponse.json({ ok: true });
}
