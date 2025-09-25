import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ClientUpsert, zodErrorResponse } from "@/lib/schemas";
import { normalizeAddress } from "@/lib/address";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySession, getAuthSecret } from "@/lib/session";

// GET /api/clients/[id]
export async function GET(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(client);
}

// PUT /api/clients/[id]
export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  // Parse + validate
  const json = await request.json().catch(() => null);
  const parsed = ClientUpsert.safeParse({ ...(json || {}), id });
  if (!parsed.success) return zodErrorResponse(parsed.error.issues);

  const data = parsed.data; // typed from zod

  // Accept either `homeAddress` or legacy `address` from the payload
  const addr = normalizeAddress((data as any).homeAddress ?? (data as any).address);

  try {
    const saved = await prisma.client.update({
      where: { id }, // ✅ use the awaited id
      data: {
        referenceId: data.referenceId ?? null,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email ?? null,
        phone: (data as any).phone ?? null,
        startDate: (data as any).startDate, // keep as-is until we migrate to @db.Date
        endDate: (data as any).endDate ?? null,

        // Store all address parts
        homeAddress: addr.label ?? "",
        postcode: addr.postcode ?? "",
        lat: addr.lat ?? null,
        lng: addr.lng ?? null,
      },
    });
    return NextResponse.json(saved);
  } catch (e: unknown) {
    const msg = String((e as any)?.message || "");
    if (msg.includes("Unique constraint failed") && msg.includes("referenceId")) {
      return NextResponse.json(
        { error: "Reference ID already in use. Please choose a different one." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg || "DB error" }, { status: 500 });
  }
}

// DELETE /api/clients/[id]
export async function DELETE(_: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const c = await cookies();
  const token = c.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySession(token, getAuthSecret())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;

  await prisma.client.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
