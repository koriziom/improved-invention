import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WorkingPatternVersionsReplace, zodErrorResponse } from "@/lib/schemas";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

export async function POST(request: NextRequest, { params }: { params: Promise<{ employeeId: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { employeeId } = await params;
  const json = await request.json().catch(() => null);
  // Accept a single version object from the client
  const parsed = WorkingPatternVersionsReplace.shape.versions.element.safeParse(json);
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);
  const body = parsed.data as any;
  // Overlap guard
  const overlap = await prisma.workingPatternVersion.findFirst({
    where: {
      employeeId,
      AND: [
        { validFrom: { lte: body.validTo } },
        { validTo: { gte: body.validFrom } },
      ],
    },
  });
  if (overlap) return NextResponse.json({ error: "Overlapping version" }, { status: 400 });
  const rec = await prisma.workingPatternVersion.create({ data: { employeeId, validFrom: body.validFrom, validTo: body.validTo, pattern: body.pattern } });
  return NextResponse.json(rec, { status: 201 });
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ employeeId: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { employeeId } = await params;
  const versions = await prisma.workingPatternVersion.findMany({ where: { employeeId }, orderBy: { validFrom: "asc" } });
  return NextResponse.json(versions);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ employeeId: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { employeeId } = await params;
  const json = await request.json().catch(() => null);
  const parsed = WorkingPatternVersionsReplace.safeParse(json);
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);
  const body = parsed.data;
  // Basic overlap check
  const sorted = [...body.versions].sort((a,b) => a.validFrom.localeCompare(b.validFrom));
  for (let i = 1; i < sorted.length; i++) {
    if (!(sorted[i-1].validTo < sorted[i].validFrom)) {
      return NextResponse.json({ error: "Versions overlap" }, { status: 400 });
    }
  }
  await prisma.$transaction([
    prisma.workingPatternVersion.deleteMany({ where: { employeeId } }),
    ...sorted.map(v => prisma.workingPatternVersion.create({ data: { employeeId, validFrom: v.validFrom, validTo: v.validTo, pattern: v.pattern } })),
  ]);
  return NextResponse.json({ ok: true });
}


