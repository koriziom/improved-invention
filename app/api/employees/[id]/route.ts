import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";
import { EmployeeUpsert, zodErrorResponse, normalizeAddress } from "@/lib/schemas";

// GET /api/employees/[id]
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const emp = await prisma.employee.findUnique({ where: { id } });
  if (!emp) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(emp);
}

// PUT /api/employees/[id]
export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const body = await req.json().catch(() => null);
  const parsed = EmployeeUpsert.safeParse({ ...(body || {}), id });
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);

  const data = parsed.data as any;
  const addr = normalizeAddress(data.homeAddress ?? data.address ?? "");

  try {
    const saved = await prisma.employee.update({
      where: { id },
      data: {
        referenceId: data.referenceId ?? null,
        type: data.type,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email ?? null,
        phone: data.phone ?? null,
        homeAddress: addr.label,
        postcode: addr.postcode,
        lat: addr.lat,
        lng: addr.lng,
        startDate: data.startDate,
        endDate: data.endDate ?? null,
        jobRoleId: data.jobRoleId ?? null,
      },
    });
    return NextResponse.json(saved);
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg.includes("Unique constraint failed") && msg.includes("referenceId")) {
      return NextResponse.json(
        { error: "Reference ID already in use. Please choose a different one." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg || "DB error" }, { status: 500 });
  }
}

// DELETE /api/employees/[id]
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  await prisma.employee.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
