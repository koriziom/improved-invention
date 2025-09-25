import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { VisitTypeUpsert, zodErrorResponse } from "@/lib/schemas";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

export async function GET() {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rows = await prisma.visitType.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(rows);
}

// Create or update by id
export async function POST(req: NextRequest) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const parsed = VisitTypeUpsert.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);

  const {
    id,
    name,
    color,
    defaultEarliestStart,
    defaultLatestEnd,
    defaultDurationMinutes,
  } = parsed.data;

  const data = {
    name,
    color: color ?? null,
    defaultEarliestStart: defaultEarliestStart ?? null,
    defaultLatestEnd: defaultLatestEnd ?? null,
    defaultDurationMinutes:
      typeof defaultDurationMinutes === "number" ? defaultDurationMinutes : null,
  };

  try {
    if (id) {
      const row = await prisma.visitType.update({
        where: { id },
        data,
      });
      return NextResponse.json(row, { status: 200 });
    }

    const row = await prisma.visitType.create({ data });
    return NextResponse.json(row, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: "duplicate_name", field: "name" },
        { status: 409 }
      );
    }
    if (e?.code === "P2025") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    throw e;
  }
}
