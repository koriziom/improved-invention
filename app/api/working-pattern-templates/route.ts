import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WorkingPatternTemplateUpsert, zodErrorResponse } from "@/lib/schemas";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

export async function GET() {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const tpls = await prisma.patternTemplate.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return NextResponse.json(tpls);
}

export async function POST(request: NextRequest) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const json = await request.json().catch(() => null);
  const parsed = WorkingPatternTemplateUpsert.safeParse(json);
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);
  const body = parsed.data;
  const rec = await prisma.patternTemplate.create({ data: { id: crypto.randomUUID(), name: body.name.trim(), pattern: body.pattern } });
  return NextResponse.json(rec, { status: 201 });
}



